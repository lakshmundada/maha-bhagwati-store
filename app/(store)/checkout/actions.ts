"use server";

import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";
import { compareCartAvailability, parseCartCheckLines, type CartCheckResult } from "@/lib/commerce/cart-check";
import { getSupabaseEnvironment } from "@/lib/supabase/env";
import { commerceAccess } from "@/lib/supabase/commerce";
import { checkoutErrors, checkoutFields } from "@/lib/commerce/checkout";
import { pincodePattern } from "@/lib/commerce/shipping";
import { createHash, createHmac } from "node:crypto";

export async function checkCart(input: unknown): Promise<CartCheckResult> {
  const lines = parseCartCheckLines(input);
  if (!lines) return { status: "invalid" };
  const environment = getSupabaseEnvironment();
  if (environment.status !== "ready") return { status: "error" };

  try {
    const client = createClient<Database>(environment.url, environment.anonKey, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
      global: { fetch: (url, options) => fetch(url, { ...options, cache: "no-store" }) },
    });
    const { data, error } = await client.from("product_variants")
      .select("id, price, stock_qty, products!inner(is_active)")
      .eq("products.is_active", true)
      .in("id", lines.map(({ variantId }) => variantId))
      .abortSignal(AbortSignal.timeout(8000));
    if (error) return { status: "error" };
    return compareCartAvailability(lines, data);
  } catch {
    return { status: "error" };
  }
}

const uuid = /^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i;

function orderLines(input: unknown) {
  const parsed = parseCartCheckLines(input);
  if (!parsed || !Array.isArray(input)) return null;
  const lines = parsed.map((line, index) => ({
    variant_id: line.variantId.toLowerCase(),
    quantity: line.quantity,
    expected_price: (input[index] as { expectedPrice?: unknown }).expectedPrice,
  }));
  if (new Set(lines.map((line) => line.variant_id)).size !== lines.length ||
    lines.some((line) => !uuid.test(line.variant_id) || line.quantity > 9999 ||
      typeof line.expected_price !== "number" || !/^\d{1,9}(?:\.\d{1,2})?$/.test(String(line.expected_price)))) return null;
  return lines as { variant_id: string; quantity: number; expected_price: number }[];
}

export async function quoteCod(input: unknown, pincode: string) {
  const lines = orderLines(input);
  if (!lines || typeof pincode !== "string" || !pincodePattern.test(pincode)) return null;
  const access = await commerceAccess("cod");
  if (!access) return null;
  const budget = await access.client.rpc("mb_consume_commerce_budget", { p_bucket: access.bucket }).abortSignal(AbortSignal.timeout(8000));
  if (budget.error || budget.data !== true) return null;
  const { data, error } = await access.client.rpc("mb_quote_cod", { p_lines: lines, p_pincode: pincode }).abortSignal(AbortSignal.timeout(8000));
  return !error ? data?.[0] ?? null : null;
}

export async function placeCod(input: unknown, contact: Record<string, string>, expectedTotal: number, key: string) {
  const lines = orderLines(input);
  if (!lines || !contact || typeof contact !== "object" || typeof key !== "string" || !uuid.test(key) ||
      typeof expectedTotal !== "number" || !/^\d{1,16}(?:\.\d{1,2})?$/.test(String(expectedTotal)) ||
      !Number.isSafeInteger(Math.round(expectedTotal * 100))) return null;
  const fields = new FormData();
  for (const { name, maxLength } of checkoutFields) {
    const value = contact[name];
    if (typeof value !== "string" || value.length > maxLength) return null;
    fields.set(name, value);
  }
  if (Object.keys(checkoutErrors(fields)).length) return null;
  const access = await commerceAccess("cod");
  if (!access) return null;
  const budget = await access.client.rpc("mb_consume_commerce_budget", { p_bucket: access.bucket }).abortSignal(AbortSignal.timeout(8000));
  if (budget.error || budget.data !== true) return null;
  const code = createHmac("sha256", access.secret).update(`tracking:${key}`).digest("base64url");
  const { data, error } = await access.client.rpc("mb_place_cod_order", {
    p_key: key,
    p_lines: lines,
    p_contact: { name: contact.fullName.trim(), email: contact.email.trim(), phone: contact.phone.trim().replace(/[\s-]/g, "") },
    p_address: { line1: contact.line1.trim(), line2: contact.line2.trim(), city: contact.city.trim(), state: contact.state.trim(), pincode: contact.pincode.trim() },
    p_tracking_digest: createHash("sha256").update(code).digest("hex"),
    p_expected_total: expectedTotal,
  }).abortSignal(AbortSignal.timeout(15000));
  if (error?.code === "P0001") return { status: "changed" as const };
  return error || !data?.[0] ? null : { status: "placed" as const, reference: data[0].order_number, trackingCode: code };
}
