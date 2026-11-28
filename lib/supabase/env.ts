export type SupabaseEnvironment =
  | { status: "ready"; url: string; anonKey: string }
  | { status: "missing"; keys: string[] }
  | { status: "invalid"; keys: string[] };

export function getSupabaseEnvironment(): SupabaseEnvironment {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) {
    const missing = [
      !url && "NEXT_PUBLIC_SUPABASE_URL",
      !anonKey && "NEXT_PUBLIC_SUPABASE_ANON_KEY",
    ].filter((key): key is string => Boolean(key));
    return { status: "missing", keys: missing };
  }

  const invalid: string[] = [];

  if (
    url !== url.trim() ||
    /^["']|["']$/.test(url) ||
    !isHttpUrl(url)
  ) {
    invalid.push("NEXT_PUBLIC_SUPABASE_URL");
  }

  if (
    anonKey !== anonKey.trim() ||
    /^["']|["']$/.test(anonKey) ||
    !isPublicSupabaseKey(anonKey)
  ) {
    invalid.push("NEXT_PUBLIC_SUPABASE_ANON_KEY");
  }

  if (invalid.length > 0) {
    return { status: "invalid", keys: invalid };
  }

  return { status: "ready", url, anonKey };
}

function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:";
  } catch {
    return false;
  }
}

function isPublicSupabaseKey(value: string): boolean {
  if (/^sb_publishable_[A-Za-z0-9_-]+$/.test(value)) return true;
  if (!/^eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(value)) return false;
  try {
    const payload = value.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    return JSON.parse(atob(payload))?.role === "anon";
  } catch {
    return false;
  }
}
