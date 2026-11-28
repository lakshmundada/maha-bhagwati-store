import { OrdersPreview } from "@/components/admin/orders-preview";
import { ShippingRules } from "@/components/admin/shipping-rules";
import { AdminNotice } from "@/components/admin/ui";
import { fulfillmentSteps, type AdminOrder, type PaymentStatus } from "@/lib/commerce/orders";
import type { requireAdministrator } from "@/lib/supabase/admin";
import { advanceOrder, saveShippingRule } from "./operation-actions";

type Client = Awaited<ReturnType<typeof requireAdministrator>>["client"];

export async function LiveShipping({ client }: { client: Client }) {
  if (process.env.MB_INR_UNITS_CONFIRMED !== "true") return <AdminNotice>Confirm stored amounts are in INR rupees before using shipping administration.</AdminNotice>;
  const { data, error } = await client.from("shipping_rules").select("*").order("zone_name");
  return error || !data ? <AdminNotice error>Shipping rules could not be loaded.</AdminNotice> : <ShippingRules rules={data} saveAction={saveShippingRule} />;
}

const payments: readonly PaymentStatus[] = ["PENDING", "PAID", "FAILED", "REFUNDED"];

export async function LiveOrders({ client }: { client: Client }) {
  if (process.env.MB_INR_UNITS_CONFIRMED !== "true") return <AdminNotice>Confirm stored amounts are in INR rupees before using order administration.</AdminNotice>;
  const { data, error } = await client.from("orders")
    .select("id,order_number,customer_name,customer_email,customer_phone,shipping_address,subtotal,shipping_fee,total_amount,payment_status,order_status,courier_name,tracking_id")
    .order("created_at", { ascending: false }).order("id").limit(100);
  if (error || !data) return <AdminNotice error>Orders could not be loaded.</AdminNotice>;
  const items = data.length ? await client.from("order_items").select("*").in("order_id", data.map(({ id }) => id)) : null;
  if (items?.error) return <AdminNotice error>Order items could not be loaded.</AdminNotice>;
  const toPaise = (amount: number) => Math.round(amount * 100);
  const orders: AdminOrder[] = data.map((row) => ({
    id: row.id, reference: row.order_number,
    fulfillment: row.order_status === "CANCELLED" ? "CANCELLED" : fulfillmentSteps.find((status) => status === row.order_status) ?? "UNKNOWN",
    payment: payments.find((status) => status === row.payment_status) ?? "UNKNOWN",
    customer: { name: row.customer_name, phone: row.customer_phone, email: row.customer_email ?? "Email unavailable",
      address: row.shipping_address && ["line1", "line2", "city", "state", "pincode"].flatMap((key) => typeof row.shipping_address[key] === "string" ? [row.shipping_address[key]] : []).filter(Boolean).join(", ") || "Address unavailable" },
    courier: row.courier_name && row.tracking_id ? { name: row.courier_name, reference: row.tracking_id } : undefined,
    subtotalPaise: toPaise(row.subtotal), shippingPaise: toPaise(row.shipping_fee), totalPaise: toPaise(row.total_amount),
    items: (items?.data ?? []).filter((item) => item.order_id === row.id).map((item) => ({
      id: item.id, title: item.product_title, pack: item.weight_label, quantity: item.quantity, unitPaise: toPaise(item.unit_price),
    })),
  }));
  return <OrdersPreview orders={orders} advanceAction={advanceOrder} />;
}
