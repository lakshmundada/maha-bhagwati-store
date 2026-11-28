import Link from "next/link";
import type { ReactNode } from "react";
import { Icon } from "./icons";
import { MobileNavigation } from "./mobile-navigation";
import { adminSections, previewHref, type AdminSection } from "./navigation";

function Brand() {
  return (
    <div className="flex items-center gap-3">
      <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#e9ab57] font-serif text-lg font-bold text-[#342316]">MB</span>
      <div className="min-w-0">
        <p className="font-serif text-base font-bold leading-tight text-[#fff7ea]">Maha Bhagwati</p>
        <p className="mt-0.5 text-xs text-[#c9b8a7]">Store administration</p>
      </div>
    </div>
  );
}

function Navigation({ active, connected }: { active: AdminSection; connected: boolean }) {
  return (
    <nav aria-label="Admin sections" className="space-y-6">
      {[
        { label: "Store", links: adminSections.slice(0, 5) },
        { label: "Preferences", links: adminSections.slice(5) },
      ].map(({ label, links }) => (
        <div key={label}>
          <p className="mb-2 px-3 text-[11px] font-semibold tracking-[.14em] text-[#c9b8a7] uppercase">{label}</p>
          <ul className="space-y-1">
            {links.map(({ id, title, icon }) => (
              <li key={id}>
                <Link href={connected ? (id === "dashboard" ? "/admin" : `/admin/${id}`) : previewHref(id)} aria-current={active === id ? "page" : undefined} className="flex min-h-11 items-center gap-3 rounded-lg border border-transparent px-3 text-sm font-medium text-[#eaded0] hover:bg-[#45362b] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f6c278] aria-[current=page]:border-[#845d39] aria-[current=page]:bg-[#503927] aria-[current=page]:text-[#ffe2b9]">
                  <Icon name={icon} className="size-[18px] shrink-0" />
                  {title}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  );
}

export function AdminShell({ active, title, children, connected = false }: { active: AdminSection; title: string; children: ReactNode; connected?: boolean }) {
  return (
    <div className="min-h-dvh bg-[#f8f5ef] font-sans text-[#30251e] lg:grid lg:grid-cols-[236px_minmax(0,1fr)]">
      <a href="#admin-main" className="sr-only z-50 rounded-lg bg-white p-3 font-semibold focus:not-sr-only focus:absolute focus:top-2 focus:left-2">Skip to content</a>
      <aside className="hidden lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col lg:overflow-y-auto bg-[#30241d] px-4 py-6 text-white">
        <div className="mb-8 px-2"><Brand /></div>
        <Navigation active={active} connected={connected} />
        <div className="mt-auto border-t border-[#59463a] pt-3 pb-9">
          <Link href="/" className="flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm text-[#eaded0] hover:bg-[#45362b] focus-visible:outline-2 focus-visible:outline-[#f6c278]">
            <Icon name="external" className="size-4" /> View storefront
          </Link>
        </div>
      </aside>
      <div className="min-w-0">
        <header className="flex min-h-16 items-center justify-between gap-2 border-b border-[#e7dfd4] bg-[#fffdf9] px-4 sm:gap-4 sm:px-7 lg:px-8">
          <div className="flex min-w-0 items-center gap-2 sm:gap-4">
            <MobileNavigation>
              <Brand />
              <div className="mt-8"><Navigation active={active} connected={connected} /></div>
              <Link href="/" className="mt-5 flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm text-[#eaded0] hover:bg-[#45362b] focus-visible:outline-2 focus-visible:outline-[#f6c278]">
                <Icon name="external" className="size-4" /> View storefront
              </Link>
            </MobileNavigation>
            <p className="text-sm font-semibold leading-tight"><span className="hidden text-stone-600 sm:inline">Workspace <span aria-hidden="true" className="mx-2 text-stone-400">/</span></span>{title}</p>
          </div>
          <div className="flex shrink-0 items-center gap-2 sm:gap-4">
            {!connected && <span className="rounded-full border border-[#ead5b3] bg-[#fff4df] px-2.5 py-1 text-xs font-semibold text-[#754319]">Development preview</span>}
            <Link href={connected ? "/admin/account" : previewHref("account")} aria-label={connected ? "Account" : "Account preview"} className="grid size-11 place-items-center rounded-full border border-[#e7dfd4] bg-white text-[#634632] hover:bg-[#f5ebdd] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#835027]">
              <Icon name="account" className="size-[18px]" />
            </Link>
          </div>
        </header>
        <main id="admin-main" tabIndex={-1} className="mx-auto max-w-7xl px-4 pt-6 pb-10 focus:outline-none sm:px-7 sm:pt-8 lg:px-8">
          {children}
        </main>
      </div>
    </div>
  );
}
