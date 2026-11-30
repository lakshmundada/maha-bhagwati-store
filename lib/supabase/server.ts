import "server-only";

import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import type { Database } from "@/types/database";
import { getSupabaseEnvironment } from "./env";

function isPublicKey(key: string) {
  if (key.startsWith("sb_publishable_")) return true;
  try {
    const payload: unknown = JSON.parse(Buffer.from(key.split(".")[1], "base64url").toString("utf8"));
    return typeof payload === "object" && payload !== null && "role" in payload && payload.role === "anon";
  } catch {
    return false;
  }
}

// Cookie writes are only allowed from a Server Action or Route Handler.
export async function createRequestSupabaseClient(writable = false) {
  const env = getSupabaseEnvironment();
  if (env.status !== "ready" || !isPublicKey(env.anonKey)) return null;
  const store = await cookies();
  return createServerClient<Database>(env.url, env.anonKey, {
    cookieOptions: { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax" },
    cookies: {
      getAll: () => store.getAll(),
      setAll: (updates) => {
        if (!writable) return;
        for (const { name, value, options } of updates) store.set(name, value, options);
      },
    },
  });
}

type MembershipCheck = (
  client: NonNullable<Awaited<ReturnType<typeof createRequestSupabaseClient>>>,
  userId: string,
) => Promise<boolean>;

export async function verifiedAdministrator(checkMembership: MembershipCheck) {
  const client = await createRequestSupabaseClient();
  if (!client) return null;
  const { data: { user }, error } = await client.auth.getUser();
  if (error || !user || user.is_anonymous || await checkMembership(client, user.id) !== true) return null;
  return { client, user };
}

export async function signInAdministrator(email: string, password: string, checkMembership: MembershipCheck) {
  const env = getSupabaseEnvironment();
  if (env.status !== "ready" || !isPublicKey(env.anonKey)) return false;
  email = email.trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254 || !password || password.length > 1024) return false;

  const store = await cookies();
  const pending: Array<(target: typeof store) => void> = [];
  const client = createServerClient<Database>(env.url, env.anonKey, {
    cookieOptions: { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax" },
    cookies: {
      getAll: () => store.getAll(),
      setAll: (updates) => {
        for (const { name, value, options } of updates) pending.push((target) => target.set(name, value, options));
      },
    },
  });
  const { data: { user }, error } = await client.auth.signInWithPassword({ email, password });
  if (error || !user || user.is_anonymous || await checkMembership(client, user.id) !== true) return false;
  // Persist the session only after the database membership check succeeds.
  for (const write of pending) write(store);
  return true;
}

export async function signOutAdministrator() {
  const client = await createRequestSupabaseClient(true);
  if (!client) return false;
  const { error } = await client.auth.signOut({ scope: "local" });
  return !error;
}
