import Link from "next/link";
import { CodOrderActions, RefreshPendingOrders } from "@/components/admin/cod-order-actions";
import { ShippingRules } from "@/components/admin/shipping-rules";
import { AdminNotice } from "@/components/admin/ui";
import { codStatuses } from "@/lib/commerce/orders";
import type { requireAdministrator } from "@/lib/supabase/admin";
import { saveShippingRule } from "./operation-actions";

type Client = Awaited<ReturnType<typeof requireAdministrator>>["client"];

export async function LiveShipping({ client }: { client: Client }) {
  if (process.env.MB_INR_UNITS_CONFIRMED !== "true") return <AdminNotice>Confirm stored amounts are in INR rupees before using shipping administration.</AdminNotice>;
  const { data, error } = await client.from("shipping_rules").select("*").order("zone_name");
  return error || !data ? <AdminNotice error>Shipping rules could not be loaded.</AdminNotice> : <ShippingRules rules={data} saveAction={saveShippingRule} />;
}


const pageSize = 25;
const currency = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" });
const orderDate = new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" });

export async function LiveOrders({ client, query }: { client: Client; query: Record<string, string | string[] | undefined> }) {
  if (process.env.MB_INR_UNITS_CONFIRMED !== "true") return <AdminNotice>Confirm stored amounts are in INR rupees before using order administration.</AdminNotice>;
  const filters = [...codStatuses, "legacy", "all"];
  const status = typeof query.status === "string" && filters.includes(query.status) ? query.status : "PENDING_APPROVAL";
  const page = typeof query.page === "string" && /^[1-9]\d{0,6}$/.test(query.page) ? Number(query.page) : 1;
  const start = (page - 1) * pageSize;
  const reference = typeof query.reference === "string" ? query.reference.trim().slice(0, 80) : "";
  let request = client.from("orders")
    .select("id,order_number,created_at,customer_name,customer_phone,shipping_address,subtotal,shipping_fee,total_amount,payment_method,payment_status,order_status,managed_cod")
    .order("created_at", { ascending: false, nullsFirst: false }).order("id").range(start, start + pageSize);
  if (status === "legacy") request = request.eq("managed_cod", false);
  else if (status !== "all") request = request.eq("managed_cod", true).eq("order_status", status);
  if (reference) request = request.eq("order_number", reference.toUpperCase());
  const { data, error } = await request;
  if (error || !data) return <AdminNotice error>Orders could not be loaded.</AdminNotice>;
  const orders = data.slice(0, pageSize);
  const items = orders.length ? await client.from("order_items").select("id,order_id,product_title,weight_label,quantity,unit_price")
    .in("order_id", orders.map(({ id }) => id)).order("id") : null;
  if (items?.error) return <AdminNotice error>Order items could not be loaded.</AdminNotice>;
  const href = (target: number) => `/admin/orders?${new URLSearchParams({ status, page: String(target), reference })}`;

  return <section className="space-y-4">
    <h2 className="text-xl font-semibold">Order queue</h2>
    {status === "PENDING_APPROVAL" && page === 1 && !reference && <RefreshPendingOrders />}
    <form action="/admin/orders" className="flex flex-wrap items-end gap-3 rounded-lg border border-stone-200 bg-white p-4">
      <label className="text-sm font-semibold">Status<select name="status" defaultValue={status} className="mt-1 block min-h-11 rounded border px-2">
        {filters.map((value) => <option key={value} value={value}>{value === "legacy" ? "Legacy orders" : value === "all" ? "All orders" : value.replaceAll("_", " ")}</option>)}
      </select></label>
      <label className="text-sm font-semibold">Order reference<input name="reference" type="search" defaultValue={reference} maxLength={80} className="mt-1 block min-h-11 max-w-full rounded border px-2" /></label>
      <button className="min-h-11 rounded bg-amber-800 px-3 text-sm font-semibold text-white">Apply filters</button>
    </form>
    {orders.length === 0 && <AdminNotice>No orders match these filters.</AdminNotice>}
    {orders.map((order) => {
      const address = order.shipping_address ?? {};
      const delivery = ["line1", "line2", "city", "state"].map((key) => address[key]).filter((value) => typeof value === "string" && value).join(", ");
      return <details key={order.id} className="rounded-lg border border-stone-200 bg-white p-4">
        <summary className="cursor-pointer break-words font-semibold">{order.order_number} · {order.order_status ?? "Unknown"} · {currency.format(order.total_amount)}</summary>
        <div className="mt-4 space-y-2 break-words text-sm">
          <p>{order.created_at ? orderDate.format(new Date(order.created_at)) : "Order date unavailable"}</p>
          <p>{order.customer_name} · {order.customer_phone}</p>
          <p>{delivery || "Address unavailable"} · Pincode {typeof address.pincode === "string" ? address.pincode : "unavailable"}</p>
          <p>{order.payment_method} payment · {order.payment_status ?? "Unknown"}</p>
          <ul className="list-inside list-disc">
            {items?.data.filter((item) => item.order_id === order.id).map((item) =>
              <li key={item.id}>{item.product_title} ({item.weight_label}) × {item.quantity} · {currency.format(item.unit_price)} per unit</li>)}
          </ul>
          <p>Subtotal {currency.format(order.subtotal)} · Shipping {currency.format(order.shipping_fee)} · Total {currency.format(order.total_amount)}</p>
          {order.managed_cod && <CodOrderActions id={order.id} status={order.order_status} />}
          {!order.managed_cod && <p>Legacy order history</p>}
        </div>
      </details>;
    })}
    <nav aria-label="Order pages" className="flex items-center gap-4 text-sm">
      {page > 1 && <Link className="py-3 underline" href={href(page - 1)}>Previous</Link>}
      <span>Page {page}</span>
      {data.length > pageSize && <Link className="py-3 underline" href={href(page + 1)}>Next</Link>}
    </nav>
  </section>;
}
