import type { ReactNode } from "react";

export function CustomerShell({ title, description, children }: { title: string; description: string; children: ReactNode }) {
  return (
    <main className="mx-auto max-w-7xl px-4 py-8 text-stone-800 sm:px-6 sm:py-12 lg:px-8">
      <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{title}</h1>
      <p className="mt-2 text-sm text-stone-600 sm:text-base">{description}</p>
      <div className="mt-6">{children}</div>
    </main>
  );
}
