"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { checkoutErrors, checkoutFields } from "@/lib/commerce/checkout";
import { formatPaise } from "@/lib/commerce/shipping";

type SummaryLine = { id: string; name: string; pack: string; quantity: number; subtotalPaise: number; imageUrl: string | null };
type CheckoutCart =
  | { status: "unavailable" | "loading" | "error" | "stale" }
  | { status: "ready"; lines: readonly SummaryLine[]; subtotalPaise: number };

const cartMessages = {
  unavailable: "We can’t load your cart here yet.",
  loading: "Loading your cart…",
  error: "Your cart could not be loaded. Return to the store and try again.",
  stale: "Prices or availability changed. Review your cart before continuing.",
};

export function CheckoutForm({ cart }: { cart: CheckoutCart }) {
  const [errors, setErrors] = useState<ReturnType<typeof checkoutErrors>>({});
  const [validated, setValidated] = useState(false);
  const canEnterDetails = cart.status === "ready" && cart.lines.length > 0;

  function validate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canEnterDetails) return;
    const issues = checkoutErrors(new FormData(event.currentTarget));
    setErrors(issues);
    const first = checkoutFields.find(({ name }) => issues[name]);
    if (first) event.currentTarget.querySelector<HTMLElement>(`#checkout-${first.name}`)?.focus();
    setValidated(!first);
  }

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
      <form method="post" noValidate onSubmit={validate} onChange={() => setValidated(false)} className="rounded-xl border border-stone-200 bg-white p-4 sm:p-6">
        <fieldset disabled={!canEnterDetails} className="grid min-w-0 gap-4 sm:grid-cols-2">
          <legend className="mb-4 text-lg font-semibold">Contact and delivery details</legend>
          {checkoutFields.map((field) => (
            <div key={field.name} className={field.name.startsWith("line") ? "sm:col-span-2" : undefined}>
              <label className="block text-sm font-semibold" htmlFor={`checkout-${field.name}`}>{field.label}</label>
              <input id={`checkout-${field.name}`} name={field.name} type={"type" in field ? field.type : "text"}
                required={field.name !== "line2"} autoComplete={field.autoComplete} maxLength={field.maxLength}
                inputMode={field.name === "pincode" ? "numeric" : undefined}
                aria-invalid={Boolean(errors[field.name])} aria-describedby={errors[field.name] ? `checkout-error-${field.name}` : undefined}
                className="mt-1 block min-h-11 w-full rounded-lg border border-stone-300 px-3 text-sm focus-visible:outline-2 focus-visible:outline-amber-800 disabled:bg-stone-100" />
              {errors[field.name] && <p id={`checkout-error-${field.name}`} className="mt-1 text-sm text-red-800">{errors[field.name]}</p>}
            </div>
          ))}
          <button className="min-h-11 justify-self-start rounded-lg border border-stone-300 px-4 text-sm font-semibold disabled:text-stone-500">Check details</button>
        </fieldset>
        {validated && <p role="status" className="mt-3 text-sm text-stone-700">Your details passed validation. Delivery serviceability still needs to be confirmed.</p>}
      </form>
      <section aria-labelledby="checkout-summary" className="self-start rounded-xl border border-stone-200 bg-white p-4 sm:p-6">
        <h2 id="checkout-summary" className="text-lg font-semibold">Order summary</h2>
        {cart.status === "ready" ? cart.lines.length ? (
          <ul className="mt-3 divide-y divide-stone-200">{cart.lines.map((line) => (
            <li key={line.id} className="flex gap-3 py-3 text-sm">
              {line.imageUrl && (
                // eslint-disable-next-line @next/next/no-img-element -- Images are supplied by the storefront adapter.
                <img src={line.imageUrl} alt="" className="size-11 shrink-0 rounded-lg object-cover" />
              )}
              <div className="min-w-0 flex-1 break-words"><p className="font-semibold">{line.name}</p><p className="text-stone-600">{line.pack} × {line.quantity}</p></div>
              <span>{formatPaise(line.subtotalPaise)}</span>
            </li>
          ))}</ul>
        ) : <p className="mt-3 text-sm text-stone-600">Your cart is empty.</p> : <p role="status" className="mt-3 text-sm text-stone-600">{cartMessages[cart.status]}</p>}
        <dl className="mt-4 grid grid-cols-2 gap-2 border-y border-stone-200 py-3 text-sm">
          <dt>Subtotal</dt><dd className="text-right">{cart.status === "ready" ? formatPaise(cart.subtotalPaise) : "Unavailable"}</dd>
          <dt>Shipping</dt><dd className="text-right">Unavailable</dd>
          <dt className="font-semibold">Final payable</dt><dd className="text-right font-semibold">Unavailable</dd>
        </dl>
        <p className="mt-3 text-sm text-stone-600">Online payment and delivery quotes are currently unavailable.</p>
        <button disabled type="button" className="mt-4 min-h-11 w-full rounded-lg bg-stone-200 px-4 text-sm font-semibold text-stone-600">Place order</button>
        <Link href="/" className="mt-3 inline-flex min-h-11 items-center text-sm font-semibold text-[#92400e] hover:underline">Continue shopping</Link>
      </section>
    </div>
  );
}
