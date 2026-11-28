"use client";

import { useState } from "react";
import { useFormStatus } from "react-dom";
import { Icon } from "./icons";
import { AdminNotice } from "./ui";

type LoginFormProps = {
  action?: (formData: FormData) => void | Promise<void>;
  error?: string;
};

const inputStyle = "min-h-12 w-full rounded-lg border border-[#d8cbbb] bg-white px-3 text-sm text-[#30251e] placeholder:text-[#77695c] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#835027] read-only:bg-[#f7f2e9]";

function SubmitButton({ preview }: { preview: boolean }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={preview || pending} className="min-h-12 w-full rounded-lg bg-[#754319] px-4 text-sm font-semibold text-white hover:bg-[#633614] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#835027] disabled:cursor-not-allowed disabled:bg-[#e9e0d4] disabled:text-[#69594c]">
      {pending ? <span role="status">Signing in…</span> : "Sign in"}
    </button>
  );
}

export function LoginForm({ action, error }: LoginFormProps) {
  const [visible, setVisible] = useState(false);
  const preview = !action;

  return (
    <section aria-labelledby="sign-in-title" className="w-full rounded-2xl border border-[#e7dfd4] bg-[#fffdf9] p-5 shadow-[0_8px_26px_#3f28100d] sm:p-8">
      <span aria-hidden="true" className="mb-4 grid size-12 place-items-center rounded-xl bg-[#f5ebdd] text-[#87512b]"><Icon name="lock" /></span>
      <p className="text-sm font-semibold text-[#814a24]">Maha Bhagwati</p>
      <h2 id="sign-in-title" className="mt-1 font-serif text-2xl font-bold">Admin portal</h2>
      <div className="mt-4">
        {preview && <AdminNotice>Authentication is disconnected. The read-only fields show examples, and sign-in is unavailable.</AdminNotice>}
        {error && <AdminNotice error>{error}</AdminNotice>}
      </div>
      <form action={action} onSubmit={preview ? (event) => event.preventDefault() : undefined} className="mt-5 space-y-4">
        <div>
          <label htmlFor="admin-email" className="mb-1.5 block text-sm font-semibold">Email address</label>
          <input id="admin-email" name={preview ? undefined : "email"} type="email" autoComplete={preview ? "off" : "username"} defaultValue={preview ? "owner@example.test" : undefined} required={!preview} readOnly={preview} className={inputStyle} />
        </div>
        <div>
          <label htmlFor="admin-password" className="mb-1.5 block text-sm font-semibold">Password</label>
          <div className="relative">
            <input id="admin-password" name={preview ? undefined : "password"} type={visible ? "text" : "password"} autoComplete={preview ? "off" : "current-password"} defaultValue={preview ? "preview-only" : undefined} required={!preview} readOnly={preview} className={`${inputStyle} pr-14`} />
            <button type="button" aria-label={visible ? "Hide password" : "Show password"} aria-controls="admin-password" onClick={() => setVisible(!visible)} className="absolute inset-y-0 right-0 grid w-12 place-items-center rounded-r-lg text-[#634632] hover:bg-[#f5ebdd] focus-visible:outline-2 focus-visible:outline-[#835027]">
              <Icon name={visible ? "eyeOff" : "eye"} />
            </button>
          </div>
        </div>
        <SubmitButton preview={preview} />
      </form>
    </section>
  );
}
