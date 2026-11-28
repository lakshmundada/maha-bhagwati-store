import Link from "next/link";
import type { ReactNode } from "react";
import { Icon, type IconName } from "./icons";

export function PageHeader({ title, description, action, operational = false }: { title: string; description: string; action?: ReactNode; operational?: boolean }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4 sm:mb-8">
      <div>
        <h1 className={`text-[2.15rem] leading-tight font-bold tracking-tight sm:text-[2.65rem] ${operational ? "font-sans" : "font-serif"}`}>{title}</h1>
        <p className="mt-1.5 max-w-xl text-sm leading-relaxed text-[#6d5d50] sm:text-base">{description}</p>
      </div>
      {action}
    </div>
  );
}

export function SectionCard({ title, icon, action, children, className = "" }: { title: string; icon: IconName; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`min-w-0 rounded-2xl border border-[#e7dfd4] bg-[#fffdf9] shadow-[0_2px_4px_#3f281005] ${className}`}>
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b border-[#efe8df] px-4 py-3.5 sm:px-5">
        <h2 className="flex items-center gap-2.5 text-[15px] font-semibold">
          <Icon name={icon} className="size-[18px] shrink-0 text-[#8b5830]" />
          {title}
        </h2>
        {action}
      </div>
      {children}
    </section>
  );
}

export function TextAction({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="inline-flex min-h-10 items-center gap-1.5 rounded-md px-1.5 text-sm font-semibold text-[#814a24] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#835027]">
      {children} <Icon name="arrow" className="size-4 shrink-0" />
    </Link>
  );
}

export function UnavailableState({ title, description, icon }: { title: string; description: string; icon: IconName }) {
  return (
    <div className="grid justify-items-center px-5 py-8 text-center sm:py-10">
      <span className="mb-3 grid size-11 place-items-center rounded-xl bg-[#f4ebdf] text-[#88552e]"><Icon name={icon} /></span>
      <p className="text-sm font-semibold">{title}</p>
      <p className="mt-1 max-w-sm text-sm leading-relaxed text-[#6d5d50]">{description}</p>
    </div>
  );
}

export function AdminNotice({ children, error = false }: { children: ReactNode; error?: boolean }) {
  return (
    <div role={error ? "alert" : undefined} className={`flex items-start gap-3 rounded-xl border px-4 py-3 text-sm leading-relaxed ${error ? "border-red-200 bg-red-50 text-red-900" : "border-[#ebdbc1] bg-[#fff7e8] text-[#694522]"}`}>
      <Icon name={error ? "alert" : "info"} className="mt-0.5 size-[18px] shrink-0" />
      <div>{children}</div>
    </div>
  );
}
