"use server";

import { revalidatePath } from "next/cache";
import { requireAdministrator } from "@/lib/supabase/admin";
import { nextFulfillment, type FulfillmentStatus } from "@/lib/commerce/orders";
import { parseShippingCharge } from "@/lib/commerce/shipping";

const uuid = /^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i;

export async function saveShippingRule(id: string | null, form: FormData) {
  const { client } = await requireAdministrator();
  if (process.env.MB_INR_UNITS_CONFIRMED !== "true" || (id !== null && !uuid.test(id))) return "Shipping writes are unavailable.";
  const zone = form.get("zone_name");
  const rate = form.get("flat_rate");
  const threshold = form.get("free_shipping_above");
  if (typeof zone !== "string" || !zone.trim() || zone.trim().length > 100 || typeof rate !== "string" || typeof threshold !== "string") return "Check the shipping rule fields.";
  const ratePaise = parseShippingCharge(rate);
  const thresholdPaise = parseShippingCharge(threshold);
  if (ratePaise === null || thresholdPaise === null || ratePaise > 9999999999 || thresholdPaise > 9999999999) return "Enter nonnegative rates within the database limit, with up to two decimals.";
  const rule = { zone_name: zone.trim(), flat_rate: ratePaise / 100, free_shipping_above: thresholdPaise / 100, cod_enabled: form.get("cod_enabled") === "on", enabled: form.get("enabled") === "on" };
  const mutation = id ? client.from("shipping_rules").update(rule).eq("id", id) : client.from("shipping_rules").insert({ id: crypto.randomUUID(), ...rule });
  const { data, error } = await mutation.select("id").single();
  if (error || !data) return "Shipping rule could not be saved.";
  revalidatePath("/admin/shipping");
  return null;
}

export async function advanceOrder(id: string, expected: FulfillmentStatus, courier: string, tracking: string) {
  const { client } = await requireAdministrator();
  const next = nextFulfillment(expected);
  if (!uuid.test(id) || !next || typeof courier !== "string" || typeof tracking !== "string") return "Invalid fulfillment transition.";
  if (next === "SHIPPED" && (!courier.trim() || courier.trim().length > 80 || !tracking.trim() || tracking.trim().length > 100)) return "Enter a courier name and tracking reference.";
  const { data, error } = await client.rpc("mb_advance_order", { p_order: id, p_expected: expected, p_next: next, p_courier: next === "SHIPPED" ? courier.trim() : null, p_tracking: next === "SHIPPED" ? tracking.trim() : null });
  if (error || !data) return "Order state changed or this transition is unavailable.";
  revalidatePath("/admin/orders");
  revalidatePath("/admin");
  return null;
}
