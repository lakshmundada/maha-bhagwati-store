import "server-only";

import { createHmac, timingSafeEqual } from "node:crypto";
import { isIP } from "node:net";
import { headers } from "next/headers";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";
import { getSupabaseEnvironment } from "./env";

const sharedProjectRef = "hfynmturlovczwgbtkfr";

function localCodRequested() {
  return process.env.NODE_ENV === "development" && process.env.MB_LOCAL_COD_TEST === "true";
}

function localCodTargetApproved() {
  const ref = process.env.MB_LOCAL_COD_TEST_PROJECT_REF;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!ref) return url === "http://127.0.0.1:54321";
  return ref !== sharedProjectRef && /^[a-z0-9]{20}$/.test(ref) &&
    url === `https://${ref}.supabase.co`;
}

function netlifyCodEnabled() {
  return process.env.NODE_ENV === "production" && process.env.MB_NETLIFY_COD === "true";
}

function verifiedNetlifyIp(request: Headers, secret: string) {
  const ip = request.get("x-mb-checkout-ip");
  const timestamp = request.get("x-mb-checkout-time");
  const signature = request.get("x-mb-checkout-signature");
  if (!ip || !isIP(ip) || !timestamp || !/^\d{13}$/.test(timestamp) ||
    Math.abs(Date.now() - Number(timestamp)) > 60_000 || !signature || !/^[a-f0-9]{64}$/.test(signature)) return null;
  const expected = createHmac("sha256", secret).update(`netlify-checkout:v1:${timestamp}:${ip}`).digest();
  return timingSafeEqual(expected, Buffer.from(signature, "hex")) ? ip : null;
}

export function commerceEnabled() {
  return (localCodRequested() ? localCodTargetApproved() : netlifyCodEnabled() || process.env.VERCEL === "1") &&
    process.env.MB_COD_ENABLED === "true" && process.env.MB_INR_UNITS_CONFIRMED === "true" &&
    Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY && (process.env.MB_COMMERCE_SECRET?.length ?? 0) >= 32);
}

export async function commerceAccess(scope: "quote" | "submit" | "receipt" | "order-status") {
  const secret = process.env.MB_COMMERCE_SECRET;
  if (!secret || !commerceEnabled()) return null;
  const request = await headers();
  const local = localCodRequested();
  if (local && (request.get("host") !== "127.0.0.1:3000" || request.get("origin") !== "http://127.0.0.1:3000")) return null;
  const ip = local ? "127.0.0.1" : netlifyCodEnabled()
    ? verifiedNetlifyIp(request, secret) : request.get("x-vercel-forwarded-for")?.trim();
  if (!ip || !isIP(ip)) return null;
  const client = createCommerceServiceClient();
  if (!client) return null;
  return {
    client,
    localDelivery: local,
    bucket: createHmac("sha256", secret).update(`budget:cod:${scope}:${ip}`).digest("hex"),
    secret,
  };
}

function createCommerceServiceClient() {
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
