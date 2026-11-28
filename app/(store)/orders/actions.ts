"use server";

import { createHash } from "node:crypto";
import { commerceAccess } from "@/lib/supabase/commerce";
import { fulfillmentSteps, type TrackingDetails } from "@/lib/commerce/orders";

export async function lookupOrder(input: { reference: string; code: string }): Promise<
  { status: "found"; order: TrackingDetails } | { status: "invalid" }
> {
  const access = await commerceAccess("tracking");
  if (!access || !input || typeof input.reference !== "string" || typeof input.code !== "string" ||
      !/^MB-[A-F0-9]{32}$/i.test(input.reference.trim()) || !/^[a-z\d_-]{43}$/i.test(input.code.trim())) return { status: "invalid" };
  const { data, error } = await access.client.rpc("mb_track_order", {
    p_number: input.reference.trim().toUpperCase(),
    p_digest: createHash("sha256").update(input.code.trim()).digest("hex"),
    p_bucket: access.bucket,
  }).abortSignal(AbortSignal.timeout(8000));
  if (error) throw new Error("Tracking service unavailable.");
  const row = data?.[0];
  if (!row) return { status: "invalid" };
  return { status: "found", order: {
    reference: row.order_number,
    fulfillment: row.order_status === "CANCELLED" ? "CANCELLED" : fulfillmentSteps.find((value) => value === row.order_status) ?? "UNKNOWN",
    courier: row.courier_name && row.tracking_id ? { name: row.courier_name, reference: row.tracking_id } : undefined,
  } };
}
