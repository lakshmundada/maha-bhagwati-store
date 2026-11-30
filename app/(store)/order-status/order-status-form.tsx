"use client";

import { useActionState } from "react";
import type { CodStatus } from "@/lib/commerce/orders";
import { checkOrderStatus } from "./actions";

const statuses: Record<CodStatus, [string, string]> = {
  PENDING_APPROVAL: ["Pending Approval", "Your order has been received and is awaiting confirmation."],
  CONFIRMED: ["Confirmed", "Your order has been accepted by our team."],
  REJECTED: ["Rejected", "Unfortunately, your order could not be accepted."],
  CANCELLED: ["Cancelled", "Your order has been cancelled."],
  COMPLETED: ["Completed", "Your order has been delivered and payment has been received."],
};

const dateFormat = new Intl.DateTimeFormat("en-IN", {
  dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata",
});
const rupees = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" });
const inputClass = "mt-1.5 block min-h-11 w-full rounded-lg border border-stone-300 bg-white px-3 text-base font-normal focus-visible:outline-2 focus-visible:outline-amber-800";

export function OrderStatusForm() {
  const [result, action, pending] = useActionState(checkOrderStatus, null);
  const order = !pending && result && "order" in result ? result.order : null;
  const status = order ? statuses[order.order_status] : null;

  return (
    <>
      <form action={action} className="mt-6 grid gap-4 rounded-xl border border-stone-200 bg-white p-4 sm:p-6">
        <label className="text-sm font-semibold">
          Order reference
          <input name="reference" required maxLength={40} autoCapitalize="characters" spellCheck={false}
            autoComplete="off" className={inputClass} />
        </label>
        <label className="text-sm font-semibold">
          Registered mobile number
          <input type="tel" name="mobile" required maxLength={18} autoComplete="tel" className={inputClass} />
        </label>
        <button type="submit" disabled={pending}
          className="min-h-11 rounded-lg bg-amber-800 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-900 disabled:opacity-70 sm:justify-self-start">
          {pending ? "Checking order status…" : "Check Order Status"}
        </button>
        <div aria-live="polite" aria-atomic="true">
          {pending ? <span className="sr-only">Checking order status</span> :
            result && "error" in result ? <p className="text-sm text-red-800">{result.error}</p> : null}
          {order && status && <span className="sr-only">Order status: {status[0]}</span>}
        </div>
      </form>
      {order && status && (
        <section aria-labelledby="status-heading" className="mt-6 rounded-xl border border-stone-200 bg-white p-4 sm:p-6">
          <h2 id="status-heading" className="text-xl font-bold">{status[0]}</h2>
          <p className="mt-1 text-sm text-stone-700">{status[1]}</p>
          <dl className="mt-5 grid gap-3 text-sm sm:grid-cols-2">
            <div><dt className="font-semibold">Order reference</dt><dd className="break-all">{order.order_number}</dd></div>
            {order.created_at && <div><dt className="font-semibold">Placed on</dt><dd>{dateFormat.format(new Date(order.created_at))}</dd></div>}
            <div><dt className="font-semibold">Total</dt><dd>{rupees.format(order.total_amount)}</dd></div>
            <div><dt className="font-semibold">Payment method</dt><dd>Cash on Delivery</dd></div>
            <div><dt className="font-semibold">Payment status</dt><dd>{order.payment_status === "PAID" ? "Paid" : "Pending"}</dd></div>
            {order.updated_at && <div><dt className="font-semibold">Last updated</dt><dd>{dateFormat.format(new Date(order.updated_at))}</dd></div>}
          </dl>
          <h3 className="mt-5 text-sm font-semibold">Products</h3>
          <ul className="mt-1 divide-y divide-stone-200 text-sm">
            {order.items.map((item, index) => (
              <li key={index} className="flex justify-between gap-3 py-2">
                <span className="min-w-0 break-words">{item.title}</span>
                <span className="shrink-0">Qty {item.quantity}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
