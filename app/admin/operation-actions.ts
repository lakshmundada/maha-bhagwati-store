"use server";

import { revalidatePath } from "next/cache";
import { requireAdministrator } from "@/lib/supabase/admin";
import { codOperations } from "@/lib/commerce/orders";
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

export async function manageCodOrder(id: string, operation: (typeof codOperations)[number], reason: string, attested: boolean) {
  const { client } = await requireAdministrator();
  if (!uuid.test(id) || !codOperations.includes(operation) || typeof reason !== "string" ||
    reason.trim().length > 500 || typeof attested !== "boolean") return "Invalid order action.";
  const { data, error } = await client.rpc("mb_manage_cod_order", {
    p_order: id, p_operation: operation, p_reason: reason, p_attested: attested,
  });
  if (error) return "The order could not be updated. Refresh before retrying.";
  if (data) return data;
  for (const path of ["/admin/orders", "/admin/inventory", "/admin/products", "/admin", "/"]) revalidatePath(path);
  revalidatePath("/products/[slug]", "page");
  return null;
}
