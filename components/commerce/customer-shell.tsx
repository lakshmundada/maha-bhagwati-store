import Link from "next/link";
import type { ReactNode } from "react";

export function CustomerShell({ title, description, children }: { title: string; description: string; children: ReactNode }) {
  return (
    <div className="min-h-dvh bg-stone-50 font-sans text-stone-800">
      <header className="border-b border-stone-200 bg-white">
        <nav aria-label="Store navigation" className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-6 px-4 py-2 sm:px-6">
          <Link href="/" className="inline-flex min-h-11 items-center rounded-sm text-lg font-semibold text-[#92400e] focus-visible:outline-2">Maha Bhagwati</Link>
          <Link href="/orders" className="inline-flex min-h-11 items-center rounded-sm text-sm font-semibold hover:underline focus-visible:outline-2">Track order</Link>
        </nav>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{title}</h1>
        <p className="mt-2 text-sm text-stone-600 sm:text-base">{description}</p>
        <div className="mt-6">{children}</div>
      </main>
      <footer className="mx-auto max-w-6xl px-4 pb-8 text-sm text-stone-600 sm:px-6">Maha Bhagwati</footer>
    </div>
  );
}
