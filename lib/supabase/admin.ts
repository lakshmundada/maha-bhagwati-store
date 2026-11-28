import "server-only";

import { notFound, redirect } from "next/navigation";
import { createRequestSupabaseClient, verifiedAdministrator } from "./server";

export function requireAdminEnabled() {
  if (process.env.MB_ADMIN_ENABLED !== "true") notFound();
}

export async function checkAdministratorMembership(client: NonNullable<Awaited<ReturnType<typeof createRequestSupabaseClient>>>) {
  const { data, error } = await client.rpc("mb_is_admin");
  return !error && data === true;
}

export async function requireAdministrator() {
  requireAdminEnabled();
  const session = await verifiedAdministrator(checkAdministratorMembership);
  if (!session) redirect("/admin/login");
  return session;
}
