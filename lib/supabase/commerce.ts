import "server-only";

import { createHmac } from "node:crypto";
import { isIP } from "node:net";
import { headers } from "next/headers";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";
import { getSupabaseEnvironment } from "./env";

export function commerceEnabled(feature: "cod" | "tracking") {
  return process.env.VERCEL === "1" &&
    (feature === "cod" ? process.env.MB_COD_ENABLED === "true" && process.env.MB_INR_UNITS_CONFIRMED === "true" : process.env.MB_TRACKING_ENABLED === "true") &&
    Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY && (process.env.MB_COMMERCE_SECRET?.length ?? 0) >= 32);
}

export async function commerceAccess(feature: "cod" | "tracking") {
  if (!commerceEnabled(feature)) return null;
  const secret = process.env.MB_COMMERCE_SECRET;
  const ip = (await headers()).get("x-vercel-forwarded-for")?.trim();
  if (!secret || !ip || !isIP(ip)) return null;
  const client = createCommerceServiceClient();
  if (!client) return null;
  return {
    client,
    bucket: createHmac("sha256", secret).update(`budget:${feature}:${ip}`).digest("hex"),
    secret,
  };
}

export function createCommerceServiceClient() {
  const env = getSupabaseEnvironment();
  const secretKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (env.status !== "ready" || !secretKey) return null;
  let privileged = /^sb_secret_[A-Za-z0-9_-]+$/.test(secretKey);
  if (!privileged) {
    try { privileged = JSON.parse(Buffer.from(secretKey.split(".")[1], "base64url").toString("utf8"))?.role === "service_role"; }
    catch { return null; }
  }
  if (!privileged) return null;
  return createClient<Database>(env.url, secretKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: { fetch: (url, options) => fetch(url, { ...options, cache: "no-store" }) },
  });
}
