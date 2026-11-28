import { fulfillmentSteps, type TrackingDetails } from "@/lib/commerce/orders";

export function OrderTimeline({ order }: { order: TrackingDetails }) {
  const current = fulfillmentSteps.findIndex((step) => step === order.fulfillment);
  if (order.fulfillment === "CANCELLED") return <p className="font-semibold text-red-800">Order cancelled</p>;

  return (
    <>
      <ol aria-label="Fulfillment progress" className="grid gap-2 sm:grid-cols-4">
        {fulfillmentSteps.map((step, index) => <li key={step} aria-current={index === current ? "step" : undefined}
          className={`rounded-lg border px-3 py-2 text-sm font-semibold capitalize ${index <= current ? "border-amber-200 bg-amber-50 text-amber-900" : "border-stone-200 text-stone-600"}`}>
          {step.toLowerCase()}<span className="sr-only"> — {index < current ? "completed" : index === current ? "current" : "pending"}</span>
        </li>)}
      </ol>
      {order.courier && <p className="mt-3 break-words text-sm text-stone-700">{order.courier.name} · Tracking reference <strong>{order.courier.reference}</strong></p>}
    </>
  );
}
