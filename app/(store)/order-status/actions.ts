"use server";

import { commerceAccess } from "@/lib/supabase/commerce";
import type { Database } from "@/types/database";

type Order = Database["public"]["Functions"]["mb_guest_order_status"]["Returns"][number];
export type LookupState = { order: Order } | { error: string } | null;

export async function checkOrderStatus(_state: LookupState, form: FormData): Promise<LookupState> {
  const rawReference = form.get("reference");
  const rawMobile = form.get("mobile");
  const reference = typeof rawReference === "string" && rawReference.length <= 40
    ? rawReference.trim().toUpperCase() : "";
  const mobile = typeof rawMobile === "string" && rawMobile.length <= 18
    ? rawMobile.trim().replace(/[\s-]/g, "").replace(/^\+91/, "") : "";
  if (!/^MB-[A-F0-9]{32}$/.test(reference) || !/^[6-9][0-9]{9}$/.test(mobile)) {
    return { error: "Enter a valid order reference and Indian mobile number." };
  }

  const unavailable = { error: "Order status is temporarily unavailable. Please try again later." };
  const access = await commerceAccess("order-status");
  if (!access) return unavailable;

  const budget = await access.client.rpc("mb_consume_commerce_budget", { p_bucket: access.bucket })
    .abortSignal(AbortSignal.timeout(8000));
  if (budget.error) return unavailable;
  if (!budget.data) return { error: "Too many attempts. Please try again in 15 minutes." };

  const { data, error } = await access.client.rpc("mb_guest_order_status", {
    p_reference: reference,
    p_mobile: mobile,
  }).abortSignal(AbortSignal.timeout(8000)).maybeSingle();
  if (error) return unavailable;
  if (!data) return { error: "No order matched those details. Check your order reference and registered mobile number." };
  return { order: data };
}
