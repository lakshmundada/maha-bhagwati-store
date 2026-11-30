"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { checkoutErrors, checkoutFields } from "@/lib/commerce/checkout";
import { cartSelection, savedCartSelection, useCart } from "@/components/store/CartProvider";
import { beginCodAttempt, checkCart, placeCod, quoteCod, recoverCodReceipt } from "@/app/(store)/checkout/actions";

const rupees = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" });

const attemptStorage = "mb_cod_attempt_v1";

type StoredAttempt = { token: string; confirmed: boolean };

function readStoredAttempt(): StoredAttempt | null {
  const value = localStorage.getItem(attemptStorage);
  return value ? JSON.parse(value) : null;
}

function saveAttempt(attempt: StoredAttempt) {
  localStorage.setItem(attemptStorage, JSON.stringify(attempt));
}

export function CheckoutForm({ codEnabled = false }: { codEnabled?: boolean }) {
  const { isHydrated, items, subtotal, clearCartIfMatching } = useCart();
  const [errors, setErrors] = useState<ReturnType<typeof checkoutErrors>>({});
  const [checking, setChecking] = useState(false);
  const [check, setCheck] = useState<{ cart: string; messages: string[]; error: boolean } | null>(null);
  const [quote, setQuote] = useState<{ cart: string; contact: Record<string, string>; subtotal: number; shipping_fee: number; total_amount: number }>();
  const [placed, setPlaced] = useState<{ reference: string; token: string }>();
  const [placing, setPlacing] = useState(false);
  const cartFingerprint = cartSelection(items);
  const latestCheck = check?.cart === cartFingerprint ? check : null;
  const currentQuote = quote?.cart === cartFingerprint ? quote : undefined;
  const orderLines = items.map(({ variantId, quantity, price }) => ({ variantId, quantity, expectedPrice: price }));
  const canEnterDetails = isHydrated && items.length > 0;
  const [recoveryMessage, setRecoveryMessage] = useState("");
  const [recoveryChecked, setRecoveryChecked] = useState(false);

  useEffect(() => {
    if (!isHydrated || !codEnabled || !navigator.locks) return;
    let active = true;
    void navigator.locks.request(attemptStorage, async () => {
      if (!active) return;
      const attempt = readStoredAttempt();
      if (attempt) {
        const receipt = await recoverCodReceipt(attempt.token);
        if (!active) return;
        if (receipt?.status === "placed" && receipt.reference) {
          if (!attempt.confirmed && receipt.cart) clearCartIfMatching(JSON.stringify([...receipt.cart].sort()));
          saveAttempt({ ...attempt, confirmed: true });
          setPlaced({ reference: receipt.reference, token: attempt.token });
        } else if (receipt?.status === "expired") {
          localStorage.removeItem(attemptStorage);
        } else if (!receipt) {
          setRecoveryMessage("We could not check the previous attempt. Try again before placing another order.");
        }
      }
      setRecoveryChecked(true);
    }).catch(() => {
      if (active) {
        setRecoveryMessage("Checkout could not access saved attempts. Enable browser storage and reload.");
        setRecoveryChecked(true);
      }
    });
    return () => { active = false; };
  }, [isHydrated, codEnabled, clearCartIfMatching]);

  async function validate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canEnterDetails || checking || placing) return;
    setCheck(null);
    setQuote(undefined);
    if (items.length > 100 || items.some(({ quantity }) => quantity > 9999)) {
      setCheck({ cart: cartFingerprint, error: true, messages: ["Reduce your cart to 100 different variants and 9,999 units per variant."] });
      return;
    }
    // The form has unnamed inputs so a native submit cannot send contact details.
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
        if (!line.available || line.price === null) return [`${item.name} (${item.weightLabel}) has only ${line.stock} available. Reduce the quantity or remove it.`];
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
          ["Your details passed validation, and catalog prices and quantities matched at the time of the check. Order placement is currently unavailable."],
      });
    } catch {
      setCheck({ cart: cartFingerprint, error: true, messages: ["Cart availability could not be checked. Please try again."] });
    } finally {
      setChecking(false);
    }
  }

  async function submitOrder() {
    if (placing || checking || !navigator.locks) return;
    setPlacing(true);
    setRecoveryMessage("");
    try {
      await navigator.locks.request(attemptStorage, async () => {
        let attempt = readStoredAttempt();
        if (attempt) {
          const receipt = await recoverCodReceipt(attempt.token);
          if (receipt?.status === "placed" && receipt.reference) {
            if (!attempt.confirmed && receipt.cart) clearCartIfMatching(JSON.stringify([...receipt.cart].sort()));
            saveAttempt({ ...attempt, confirmed: true });
            setPlaced({ reference: receipt.reference, token: attempt.token });
            return;
          }
          if (!receipt) throw new Error("Receipt unavailable");
          if (receipt.status === "expired") {
            localStorage.removeItem(attemptStorage);
            attempt = null;
          }
        }
        if (!currentQuote) {
          setRecoveryMessage("No order was found for this attempt. Check your details and cart to continue.");
          return;
        }
        if (savedCartSelection() !== cartFingerprint) {
          setQuote(undefined);
          setRecoveryMessage("The cart changed in another tab. Review it and request a new quote.");
          return;
        }
        if (!attempt) {
          const token = await beginCodAttempt();
          if (!token) throw new Error("Checkout unavailable");
          attempt = { token, confirmed: false };
          saveAttempt(attempt);
        }
        const result = await placeCod(orderLines, currentQuote.contact, currentQuote.total_amount, attempt.token);
        if (result?.status === "placed") {
          clearCartIfMatching(cartFingerprint);
          saveAttempt({ ...attempt, confirmed: true });
          setPlaced({ reference: result.reference, token: attempt.token });
        } else if (result?.status === "changed") {
          setQuote(undefined);
          setCheck({ cart: cartFingerprint, error: true, messages: ["Price, stock or delivery changed. Review your cart and request a new quote."] });
        } else throw new Error("Order confirmation unavailable");
      });
    } catch {
      setRecoveryMessage("We could not confirm the order. Check the saved attempt before trying again.");
    } finally {
      setPlacing(false);
    }
  }

  async function dismissReceipt() {
    try {
      await navigator.locks.request(attemptStorage, () => {
        const attempt = readStoredAttempt();
        if (attempt?.confirmed && attempt.token === placed?.token) localStorage.removeItem(attemptStorage);
      });
      setPlaced(undefined);
      setQuote(undefined);
    } catch {
      setRecoveryMessage("The saved receipt could not be dismissed. Please reload.");
    }
  }

  if (placed) return <section className="space-y-3 rounded-xl border border-green-200 bg-white p-5" aria-live="polite">
    <h2 className="text-xl font-semibold">Cash-on-delivery order received</h2>
    <p>Your order has been received and is subject to confirmation by our team.</p>
    <p>Order reference: <strong>{placed.reference}</strong></p>
    <p className="text-sm">Save your order reference and use your registered mobile number to check your order status anytime.</p>
    <Link href="/order-status" className="text-sm font-semibold text-amber-900 underline">Check Order Status</Link>
    <button type="button" onClick={dismissReceipt} className="min-h-11 font-semibold text-amber-800">Dismiss receipt</button>
    {recoveryMessage && <p role="alert">{recoveryMessage}</p>}
  </section>;

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
      <form method="post" noValidate onSubmit={validate} onChange={() => { setCheck(null); setQuote(undefined); }} className="rounded-xl border border-stone-200 bg-white p-4 sm:p-6">
        <fieldset disabled={!canEnterDetails || checking || placing} className="grid min-w-0 gap-4 sm:grid-cols-2">
          <legend className="mb-4 text-lg font-semibold">Contact and delivery details</legend>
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
          <dt>Shipping</dt><dd className="text-right">{currentQuote ? rupees.format(currentQuote.shipping_fee) : "Calculated after pincode check"}</dd>
          {currentQuote && <><dt className="font-semibold">Final payable</dt><dd className="text-right font-semibold">{rupees.format(currentQuote.total_amount)}</dd></>}
        </dl>
        <p className="mt-3 text-sm text-stone-600">{codEnabled ? "Payment method: cash on delivery. Orders are subject to confirmation." : "Cash-on-delivery ordering is currently unavailable."}</p>
        {recoveryMessage && <p role="alert" className="mt-3 text-sm text-red-800">{recoveryMessage}</p>}
        {codEnabled && !recoveryChecked && isHydrated && <p className="mt-3 text-sm">{typeof navigator !== "undefined" && navigator.locks ? "Checking saved attempts…" : "Checkout requires a browser that supports Web Locks."}</p>}
        <button disabled={!currentQuote || checking || placing || !recoveryChecked} type="button" onClick={submitOrder} className="mt-4 min-h-11 w-full rounded-lg bg-amber-800 px-4 text-sm font-semibold text-white disabled:bg-stone-200 disabled:text-stone-600">{placing ? "Checking order…" : "Place order"}</button>
        {recoveryMessage && recoveryChecked && <button type="button" disabled={placing || checking} onClick={() => void submitOrder()} className="mt-3 block min-h-11 text-sm font-semibold text-amber-800">Check saved attempt</button>}
        <Link href="/" className="mt-3 inline-flex min-h-11 items-center text-sm font-semibold text-[#92400e] hover:underline">Continue shopping</Link>
      </section>
    </div>
  );
}
