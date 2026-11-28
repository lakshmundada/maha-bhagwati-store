import { Suspense } from "react";
import { LoginForm } from "@/components/admin/login-form";
import { requireAdminEnabled } from "@/lib/supabase/admin";
import { loginAdministrator } from "../actions";

export default function AdministratorLogin({ searchParams }: PageProps<"/admin/login">) {
  requireAdminEnabled();
  return <Suspense fallback={<p role="status">Loading sign-in…</p>}><LoginContent searchParams={searchParams} /></Suspense>;
}

async function LoginContent({ searchParams }: Pick<PageProps<"/admin/login">, "searchParams">) {
  const { error } = await searchParams;
  return <main className="grid min-h-dvh place-items-center bg-stone-50 p-4 text-stone-800">
    <h1 className="sr-only">Administrator sign-in</h1>
    <div className="w-full max-w-md"><LoginForm action={loginAdministrator} error={error === "1" ? "Sign-in was unsuccessful." : undefined} /></div>
  </main>;
}
