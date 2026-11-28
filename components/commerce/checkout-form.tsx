"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { checkoutErrors, checkoutFields } from "@/lib/commerce/checkout";
import { useCart } from "@/components/store/CartProvider";
import { checkCart } from "@/app/(store)/checkout/actions";

const rupees = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" });

export function CheckoutForm() {
  const { isHydrated, items, subtotal } = useCart();
  const [errors, setErrors] = useState<ReturnType<typeof checkoutErrors>>({});
  const [checking, setChecking] = useState(false);
  const [check, setCheck] = useState<{ cart: string; messages: string[]; error: boolean } | null>(null);
  const cartFingerprint = JSON.stringify(items.map(({ variantId, quantity, price }) => [variantId, quantity, price]));
  const latestCheck = check?.cart === cartFingerprint ? check : null;
  const canEnterDetails = isHydrated && items.length > 0;

  async function validate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canEnterDetails || checking) return;
    setCheck(null);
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

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
      <form method="post" noValidate onSubmit={validate} onChange={() => setCheck(null)} className="rounded-xl border border-stone-200 bg-white p-4 sm:p-6">
        <fieldset disabled={!canEnterDetails || checking} className="grid min-w-0 gap-4 sm:grid-cols-2">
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
          <dt>Estimated subtotal</dt><dd className="text-right">{isHydrated ? rupees.format(subtotal) : "Unavailable"}</dd>
          <dt>Shipping</dt><dd className="text-right">Unavailable</dd>
          <dt className="font-semibold">Final payable</dt><dd className="text-right font-semibold">Unavailable</dd>
        </dl>
        <p className="mt-3 text-sm text-stone-600">Prices and stock require confirmation before ordering. Online payment and delivery quotes are currently unavailable.</p>
        <button disabled type="button" className="mt-4 min-h-11 w-full rounded-lg bg-stone-200 px-4 text-sm font-semibold text-stone-600">Place order</button>
        <Link href="/" className="mt-3 inline-flex min-h-11 items-center text-sm font-semibold text-[#92400e] hover:underline">Continue shopping</Link>
      </section>
    </div>
  );
}
