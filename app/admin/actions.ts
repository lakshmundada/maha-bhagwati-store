"use server";

import { redirect } from "next/navigation";
import { checkAdministratorMembership, requireAdminEnabled } from "@/lib/supabase/admin";
import { signInAdministrator, signOutAdministrator } from "@/lib/supabase/server";

export async function loginAdministrator(form: FormData) {
  requireAdminEnabled();
  const email = form.get("email");
  const password = form.get("password");
  let allowed = false;
  if (typeof email === "string" && typeof password === "string") {
    try {
      allowed = await signInAdministrator(email, password, checkAdministratorMembership);
    } catch {
      // Use a generic failure for an invalid identity, denied membership, or unavailable Auth.
    }
  }
  redirect(allowed ? "/admin" : "/admin/login?error=1");
}

export async function logoutAdministrator() {
  requireAdminEnabled();
  await signOutAdministrator();
  redirect("/admin/login");
}
