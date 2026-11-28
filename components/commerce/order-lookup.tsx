"use client";

import { useState, type FormEvent } from "react";
import type { TrackingDetails } from "@/lib/commerce/orders";
import { OrderTimeline } from "./order-timeline";

type LookupResult = { status: "found"; order: TrackingDetails } | { status: "invalid" };

export function OrderLookup({ lookup }: { lookup?: (input: { reference: string; code: string }) => Promise<LookupResult> }) {
  const [pending, setPending] = useState(false);
  const [status, setStatus] = useState<"invalid" | "error">();
  const [order, setOrder] = useState<TrackingDetails>();

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!lookup || pending) return;
    const form = event.currentTarget;
    const values = new FormData(form);
    const reference = String(values.get("reference") ?? "").trim();
    const code = String(values.get("code") ?? "").trim();
    setStatus(undefined);
    setOrder(undefined);
    if (!/^[a-z\d-]{4,64}$/i.test(reference) || !/^[a-z\d_-]{16,128}$/i.test(code)) {
      setStatus("invalid");
      return;
    }
    setPending(true);
    try {
      const result = await lookup({ reference, code });
      if (result.status === "found") setOrder(result.order);
      else setStatus("invalid");
    } catch {
      setStatus("error");
    } finally {
      setPending(false);
      form.reset();
    }
  }

  const input = "mt-1 block min-h-11 w-full rounded-lg border border-stone-300 px-3 focus-visible:outline-2 focus-visible:outline-amber-800 disabled:bg-stone-100";
  return (
    <section aria-labelledby="order-lookup" className="max-w-2xl rounded-xl border border-stone-200 bg-white p-4 sm:p-6">
      <h2 id="order-lookup" className="text-lg font-semibold">Order lookup</h2>
      <p className="mt-2 text-sm text-stone-600">{!lookup && "Online tracking is currently unavailable. "}Lookup requires an order reference and the private tracking code from the order confirmation.</p>
      <form method="post" onSubmit={submit} className="mt-4">
        <fieldset disabled={!lookup || pending} className="grid gap-4">
          <legend className="sr-only">Order verification</legend>
          <label className="text-sm font-semibold">Order reference<input name="reference" required maxLength={64} className={input} autoComplete="off" /></label>
          <label className="text-sm font-semibold">Private tracking code<input name="code" required maxLength={128} className={input} type="password" autoComplete="off" /></label>
          <button className="min-h-11 rounded-lg bg-[#92400e] px-4 text-sm font-semibold text-white focus-visible:outline-2 focus-visible:outline-offset-2 disabled:bg-stone-200 disabled:text-stone-600">{pending ? "Looking up order…" : "Look up order"}</button>
        </fieldset>
      </form>
      {pending && <p role="status" className="mt-3 text-sm">Checking order details…</p>}
      {status && <p role="alert" className="mt-3 text-sm text-red-800">{status === "invalid" ? "Check your order reference and private tracking code." : "Order lookup is temporarily unavailable. Try again later."}</p>}
      {order && <div className="mt-4 border-t border-stone-200 pt-4"><h3 className="mb-3 font-semibold">Order {order.reference}</h3><OrderTimeline order={order} /></div>}
    </section>
  );
}
