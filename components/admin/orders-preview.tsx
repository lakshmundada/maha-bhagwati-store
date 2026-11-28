"use client";

import { useState } from "react";
import { OrderTimeline } from "@/components/commerce/order-timeline";
import { fulfillmentSteps, nextFulfillment, type AdminOrder, type PaymentStatus } from "@/lib/commerce/orders";
import { formatPaise } from "@/lib/commerce/shipping";
import { AdminNotice, PageHeader, SectionCard, UnavailableState } from "./ui";
import { primaryButton, productInput, secondaryButton } from "./products/styles";

const payments: readonly PaymentStatus[] = ["PENDING", "PAID", "FAILED", "REFUNDED"];

type AdvanceAction = (id: string, expected: AdminOrder["fulfillment"], courier: string, tracking: string) => Promise<string | null>;

export function OrdersPreview({ orders, exampleHref, advanceAction }: {
  orders?: readonly AdminOrder[];
  exampleHref?: string;
  advanceAction?: AdvanceAction;
}) {
  const [query, setQuery] = useState("");
  const [fulfillment, setFulfillment] = useState("");
  const [payment, setPayment] = useState("");
  const [selected, setSelected] = useState<string>();
  const rows = orders?.filter((order) =>
    order.reference.toLowerCase().includes(query.trim().toLowerCase()) &&
    (!fulfillment || fulfillment === order.fulfillment) && (!payment || payment === order.payment));
  const detail = rows?.find(({ reference }) => reference === selected);
  return (
    <>
      <PageHeader operational title="Order management" description="Review payment, packing, dispatch, and delivery." />
      {orders && exampleHref && <div className="mb-4"><AdminNotice>Synthetic order data for development review.</AdminNotice></div>}
      <SectionCard title="Order queue" icon="orders" action={exampleHref && <a className={secondaryButton} href={exampleHref}>{orders ? "Back to order queue" : "View synthetic example"}</a>}>
        <fieldset disabled={!orders} className="grid gap-3 border-b border-stone-200 p-4 sm:grid-cols-3">
          <legend className="sr-only">Order filters</legend>
          <label className="text-sm font-semibold">Order reference<input type="search" className={productInput} value={query} onChange={(event) => setQuery(event.target.value)} /></label>
          <label className="text-sm font-semibold">Fulfillment<select className={productInput} value={fulfillment} onChange={(event) => setFulfillment(event.target.value)}><option value="">All statuses</option>{[...fulfillmentSteps, "CANCELLED"].map((value) => <option key={value}>{value}</option>)}</select></label>
          <label className="text-sm font-semibold">Payment<select className={productInput} value={payment} onChange={(event) => setPayment(event.target.value)}><option value="">All statuses</option>{payments.map((value) => <option key={value}>{value}</option>)}</select></label>
        </fieldset>
        {!rows?.length ? <UnavailableState icon="orders" title={orders?.length === 0 ? "No orders yet" : orders ? "No matching orders" : "Orders unavailable"} description={orders?.length === 0 ? "New orders will appear here." : orders ? "Adjust your search or filters." : "The queue requires a secure connection to the order service."} /> :
          <ul className="divide-y divide-stone-200">{rows.map((order) => <li key={order.reference} className="flex flex-wrap items-center justify-between gap-3 p-4"><div><strong>{order.reference}</strong><p className="text-sm text-stone-600">{order.fulfillment} · Payment {order.payment.toLowerCase()} · {formatPaise(order.totalPaise)}</p></div><button type="button" aria-expanded={selected === order.reference} className={secondaryButton} onClick={() => setSelected(selected === order.reference ? undefined : order.reference)}>{selected === order.reference ? "Hide details" : "View details"}</button></li>)}</ul>}
      </SectionCard>
      {detail && <OrderDetails key={detail.reference} order={detail} advanceAction={advanceAction} />}
    </>
  );
}

function OrderDetails({ order, advanceAction }: { order: AdminOrder; advanceAction?: AdvanceAction }) {
  const [courier, setCourier] = useState(order.courier?.name ?? "");
  const [tracking, setTracking] = useState(order.courier?.reference ?? "");
  const next = nextFulfillment(order.fulfillment);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string>();
  const canAdvance = Boolean(advanceAction && order.id && !pending);
  async function advance() {
    if (!advanceAction || !order.id || pending) return;
    setPending(true);
    setError(undefined);
    try { setError(await advanceAction(order.id, order.fulfillment, courier, tracking) ?? undefined); }
    catch { setError("Fulfillment could not be updated."); }
    finally { setPending(false); }
  }
  return (
    <SectionCard title={`Order ${order.reference}`} icon="orders" className="mt-5">
      <div className="grid gap-5 p-4 sm:p-5">
        <OrderTimeline order={order} />
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="break-words text-sm"><h3 className="font-semibold">Customer and delivery address</h3><p>{order.customer.name}</p><p>{order.customer.email}</p><p>{order.customer.phone}</p><p>{order.customer.address}</p></div>
          <div className="text-sm"><h3 className="font-semibold">Payment {order.payment.toLowerCase()}</h3>
            <dl className="mt-2 grid grid-cols-2 gap-1"><dt>Subtotal</dt><dd>{formatPaise(order.subtotalPaise)}</dd><dt>Shipping</dt><dd>{formatPaise(order.shippingPaise)}</dd><dt className="font-semibold">Total</dt><dd className="font-semibold">{formatPaise(order.totalPaise)}</dd></dl>
          </div>
        </div>
        <div><h3 className="font-semibold">Purchased products</h3><ul className="mt-2 divide-y divide-stone-200">{order.items.map((item) => <li key={item.id} className="flex flex-wrap justify-between gap-2 py-2 text-sm"><span>{item.title} · {item.pack} × {item.quantity}</span><span>{formatPaise(item.unitPaise * item.quantity)}</span></li>)}</ul></div>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-sm font-semibold">Courier name<input className={productInput} maxLength={80} value={courier} onChange={(event) => setCourier(event.target.value)} /></label>
          <label className="text-sm font-semibold">Tracking reference<input className={productInput} maxLength={100} value={tracking} onChange={(event) => setTracking(event.target.value)} /></label>
        </div>
        <p className="text-sm text-stone-600">{advanceAction ? "Courier details are saved when marking an order shipped." : "Fulfillment changes require authenticated order access."} Cancellation policy is pending approval.</p>
        {error && <AdminNotice error>{error}</AdminNotice>}
        <div className="flex flex-wrap gap-2">{next && <button type="button" className={primaryButton} disabled={!canAdvance} onClick={advance}>{pending ? "Updating…" : `Mark ${next.toLowerCase()}`}</button>}</div>
      </div>
    </SectionCard>
  );
}
