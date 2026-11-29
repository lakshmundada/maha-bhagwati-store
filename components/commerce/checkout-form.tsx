"use client";

import Link from "next/link";
import { useRef, useState, type FormEvent } from "react";
import { checkoutErrors, checkoutFields } from "@/lib/commerce/checkout";
import { estimateShippingFee } from "@/lib/commerce/shipping";
import { useCart } from "@/components/store/CartProvider";
import { checkCart, placeCod, quoteCod } from "@/app/(store)/checkout/actions";

const rupees = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" });

export function CheckoutForm({ codEnabled = false }: { codEnabled?: boolean }) {
  const { isHydrated, items, subtotal, clearCart } = useCart();
  const [errors, setErrors] = useState<ReturnType<typeof checkoutErrors>>({});
  const [checking, setChecking] = useState(false);
  const [check, setCheck] = useState<{ cart: string; messages: string[]; error: boolean } | null>(null);
  const [quote, setQuote] = useState<{ cart: string; contact: Record<string, string>; subtotal: number; shipping_fee: number; total_amount: number }>();
  const [placed, setPlaced] = useState<{ reference: string; trackingCode: string }>();
  const [placing, setPlacing] = useState(false);
  const orderAttempt = useRef<{ fingerprint: string; key: string } | null>(null);
  const cartFingerprint = JSON.stringify(items.map(({ variantId, quantity, price }) => [variantId, quantity, price]));
  const latestCheck = check?.cart === cartFingerprint ? check : null;
  const currentQuote = quote?.cart === cartFingerprint ? quote : undefined;
  const orderLines = items.map(({ variantId, quantity, price }) => ({ variantId, quantity, expectedPrice: price }));
  const canEnterDetails = isHydrated && items.length > 0;
  const hasCart = canEnterDetails;
  const estimatedShipping = estimateShippingFee(subtotal);

  async function validate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canEnterDetails || checking) return;
    setCheck(null);
    setQuote(undefined);
    // The preview form has unnamed inputs so a native submit cannot send contact details.
    const values = new FormData();
    for (const { name } of checkoutFields) {
      const input = event.currentTarget.querySelector<HTMLInputElement>(`#checkout-${name}`);
      if (input) values.set(name, input.value);
    }
    const issues = checkoutErrors(values);
    setErrors(issues);
    const first = checkoutFields.find(({ name }) => issues[name]);
    if (first) {
      event.currentTarget.querySelector<HTMLElement>(`#checkout-${first.name}`)?.focus();
      return;
    }
    setChecking(true);
    try {
      const result = await checkCart(items.map(({ variantId, quantity }) => ({ variantId, quantity })));
      if (result.status !== "checked") throw new Error("Cart check unavailable");
      const listed = new Map(items.map((item) => [item.variantId, item]));
      const messages = result.items.flatMap((line) => {
        const item = listed.get(line.variantId);
        if (!item) return [];
        if (!line.available || line.price === null) return [`${item.name} (${item.weightLabel}) is unavailable in the requested quantity.`];
        if (line.price !== item.price) return [`${item.name} (${item.weightLabel}) now costs ${rupees.format(line.price)} per pack.`];
        return [];
      });
      if (!messages.length && codEnabled) {
        const contact = Object.fromEntries(checkoutFields.map(({ name }) => [name, String(values.get(name) ?? "").trim()]));
        const amount = await quoteCod(orderLines, contact.pincode);
        if (amount) {
          setQuote({ ...amount, cart: cartFingerprint, contact });
          return;
        }
        messages.push("A cash-on-delivery quote is unavailable for this cart and pincode.");
      }
      setCheck({
        cart: cartFingerprint,
        error: messages.length > 0,
        messages: messages.length ? [...messages, "Review your cart against the catalog. No cart items were changed."] :
          ["Your details passed validation, and catalog prices and quantities matched at the time of the check. Delivery charges and order placement are still unavailable."],
      });
    } catch {
      setCheck({ cart: cartFingerprint, error: true, messages: ["Cart availability could not be checked. Please try again."] });
    } finally {
      setChecking(false);
    }
  }

  async function submitOrder() {
    if (!currentQuote || placing || checking) return;
    const fingerprint = JSON.stringify([cartFingerprint, currentQuote.contact, currentQuote.total_amount]);
    if (orderAttempt.current && orderAttempt.current.fingerprint !== fingerprint) {
      setCheck({ cart: cartFingerprint, error: true, messages: ["An earlier order attempt is unresolved. Retry with the same details to avoid duplicate orders."] });
      return;
    }
    const attempt = orderAttempt.current ?? { fingerprint, key: crypto.randomUUID() };
    orderAttempt.current = attempt;
    setPlacing(true);
    setCheck(null);
    try {
      const result = await placeCod(orderLines, currentQuote.contact, currentQuote.total_amount, attempt.key);
      if (result?.status === "placed") {
        setPlaced(result);
        orderAttempt.current = null;
        clearCart();
      } else if (result?.status === "changed") {
        orderAttempt.current = null;
        setQuote(undefined);
        setCheck({ cart: cartFingerprint, error: true, messages: ["Price, stock or delivery changed. Review your cart and request a new quote."] });
      } else throw new Error("Order confirmation unavailable");
    } catch {
      setCheck({ cart: cartFingerprint, error: true, messages: ["We could not confirm the order. Retry with the same details to avoid duplicate orders."] });
    } finally { setPlacing(false); }
  }

  if (placed) return <section className="space-y-3 rounded-xl border border-green-200 bg-white p-5" aria-live="polite">
    <h2 className="text-xl font-semibold">Cash-on-delivery order placed</h2>
    <p>Order reference: <strong>{placed.reference}</strong></p>
    <p className="break-all">Private tracking code: <strong>{placed.trackingCode}</strong></p>
    <p className="text-sm">Save both values to track your order. Keep the code private.</p>
    <Link className="font-semibold text-amber-800" href="/orders">Track your order</Link>
  </section>;

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
      <form method="post" noValidate onSubmit={validate} onChange={() => { setCheck(null); setQuote(undefined); }} className="rounded-xl border border-stone-200 bg-white p-4 sm:p-6">
        <fieldset disabled={!canEnterDetails || checking || placing} className="grid min-w-0 gap-4 sm:grid-cols-2">
          <legend className="mb-4 text-lg font-semibold">Contact and delivery details</legend>
          <label className="block text-sm font-semibold sm:col-span-2" htmlFor="checkout-payment-method">
            Payment method
            <select id="checkout-payment-method" name="paymentMethod" defaultValue="COD"
              className="mt-1 block min-h-11 w-full rounded-lg border border-stone-300 bg-white px-3 text-sm focus-visible:outline-2 focus-visible:outline-amber-800 disabled:bg-stone-100">
              <option value="COD">Cash on delivery</option>
              <option value="UPI" disabled>UPI — Coming soon</option>
              <option value="CARD" disabled>Credit/debit card — Coming soon</option>
              <option value="NET_BANKING" disabled>Net banking — Coming soon</option>
            </select>
          </label>
          {checkoutFields.map((field) => (
            <div key={field.name} className={field.name.startsWith("line") ? "sm:col-span-2" : undefined}>
              <label className="block text-sm font-semibold" htmlFor={`checkout-${field.name}`}>{field.label}</label>
              <input id={`checkout-${field.name}`} type={"type" in field ? field.type : "text"}
                required={field.name !== "line2"} autoComplete={field.autoComplete} maxLength={field.maxLength}
                inputMode={field.name === "pincode" ? "numeric" : undefined}
                aria-invalid={Boolean(errors[field.name])} aria-describedby={errors[field.name] ? `checkout-error-${field.name}` : undefined}
                className="mt-1 block min-h-11 w-full rounded-lg border border-stone-300 px-3 text-sm focus-visible:outline-2 focus-visible:outline-amber-800 disabled:bg-stone-100" />
              {errors[field.name] && <p id={`checkout-error-${field.name}`} className="mt-1 text-sm text-red-800">{errors[field.name]}</p>}
            </div>
          ))}
          <button className="min-h-11 justify-self-start rounded-lg border border-stone-300 px-4 text-sm font-semibold disabled:text-stone-500">{checking ? "Checking cart…" : "Check details and cart"}</button>
        </fieldset>
        {latestCheck && <ul role={latestCheck.error ? "alert" : "status"} className={`mt-3 space-y-1 text-sm ${latestCheck.error ? "text-red-800" : "text-stone-700"}`}>
          {latestCheck.messages.map((message) => <li key={message}>{message}</li>)}
        </ul>}
      </form>
      <section aria-labelledby="checkout-summary" className="self-start rounded-xl border border-stone-200 bg-white p-4 sm:p-6">
        <h2 id="checkout-summary" className="text-lg font-semibold">Order summary</h2>
        {isHydrated ? items.length ? (
          <ul className="mt-3 divide-y divide-stone-200">{items.map((line) => (
            <li key={line.variantId} className="flex gap-3 py-3 text-sm">
              {line.imageUrl && (
                // eslint-disable-next-line @next/next/no-img-element -- Images are supplied by the storefront adapter.
                <img src={line.imageUrl} alt="" className="size-11 shrink-0 rounded-lg object-cover" />
              )}
              <div className="min-w-0 flex-1 break-words"><p className="font-semibold">{line.name}</p><p className="text-stone-600">{line.weightLabel} × {line.quantity}</p></div>
              <span>{rupees.format(line.price * line.quantity)}</span>
            </li>
          ))}</ul>
        ) : <p className="mt-3 text-sm text-stone-600">Your cart is empty.</p> : <p role="status" className="mt-3 text-sm text-stone-600">Loading your cart…</p>}
        <dl className="mt-4 grid grid-cols-2 gap-2 border-y border-stone-200 py-3 text-sm">
          <dt>{currentQuote ? "Subtotal" : "Estimated subtotal"}</dt><dd className="text-right">{isHydrated ? rupees.format(currentQuote?.subtotal ?? subtotal) : "Unavailable"}</dd>
          <dt>{currentQuote ? "Shipping" : "Estimated shipping"}</dt><dd className="text-right">{currentQuote ? rupees.format(currentQuote.shipping_fee) : hasCart ? rupees.format(estimatedShipping) : "Unavailable"}</dd>
          <dt className="font-semibold">{currentQuote ? "Final payable" : "Estimated final payable"}</dt><dd className="text-right font-semibold">{currentQuote ? rupees.format(currentQuote.total_amount) : hasCart ? rupees.format(subtotal + estimatedShipping) : "Unavailable"}</dd>
        </dl>
        <p className="mt-3 text-sm text-stone-600">{codEnabled ? "Payment method: cash on delivery. Stock and prices are checked again when you order." : "Prices and stock require confirmation before ordering. Online payment and delivery quotes are currently unavailable."}</p>
        <button disabled={!currentQuote || checking || placing} type="button" onClick={submitOrder} className="mt-4 min-h-11 w-full rounded-lg bg-amber-800 px-4 text-sm font-semibold text-white disabled:bg-stone-200 disabled:text-stone-600">{placing ? "Placing order…" : "Place order"}</button>
        <Link href="/" className="mt-3 inline-flex min-h-11 items-center text-sm font-semibold text-[#92400e] hover:underline">Continue shopping</Link>
      </section>
    </div>
  );
}
