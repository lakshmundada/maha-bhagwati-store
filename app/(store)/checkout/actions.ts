"use server";

import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";
import { compareCartAvailability, parseCartCheckLines, type CartCheckResult } from "@/lib/commerce/cart-check";
import { getSupabaseEnvironment } from "@/lib/supabase/env";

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
