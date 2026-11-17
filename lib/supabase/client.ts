import { createBrowserClient } from "@supabase/ssr";
import type { Database } from "@/types/database";
import { getSupabaseEnvironment } from "@/lib/supabase/env";

export function createClient() {
  const environment = getSupabaseEnvironment();

  if (environment.status !== "ready") {
    throw new Error(
      `Supabase environment is ${environment.status}; check: ${environment.keys.join(", ")}.`,
    );
  }

  return createBrowserClient<Database>(
    environment.url,
    environment.anonKey,
  );
}