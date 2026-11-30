import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { getSupabaseEnvironment } from "@/lib/supabase/env";
import type { Database } from "@/types/database";

// Next.js 16 still supports Edge middleware for adapters that cannot bundle Node Proxy.
export async function middleware(request: NextRequest) {
  let response = NextResponse.next({ request });
  if (process.env.MB_ADMIN_ENABLED !== "true") return response;
  const env = getSupabaseEnvironment();
  if (env.status !== "ready") return response;
  const client = createServerClient<Database>(env.url, env.anonKey, {
    cookieOptions: { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax" },
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(updates, headers) {
        for (const { name, value } of updates) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of updates) response.cookies.set(name, value, options);
        for (const [key, value] of Object.entries(headers ?? {})) response.headers.set(key, value);
      },
    },
  });
  try { await client.auth.getClaims(); } catch { /* Page and action guards verify identity independently. */ }
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

export const config = { matcher: ["/admin/:path*"] };
