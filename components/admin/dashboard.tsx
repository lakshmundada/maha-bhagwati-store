import Link from "next/link";
import { Icon, type IconName } from "./icons";
import { previewHref, type AdminSection } from "./navigation";
import { AdminNotice, PageHeader, SectionCard, TextAction, UnavailableState } from "./ui";

type DashboardMetric = {
  label: string;
  icon: IconName;
  value: string | null;
};

const quickLinks = [
  { view: "products", title: "Product catalog", detail: "Listings and availability", icon: "products" },
  { view: "inventory", title: "Inventory", detail: "Pack sizes, SKUs and stock", icon: "inventory" },
  { view: "orders", title: "Order queue", detail: "Payment and fulfillment", icon: "orders" },
  { view: "shipping", title: "Shipping rules", detail: "Zones and delivery charges", icon: "shipping" },
] as const satisfies readonly { view: AdminSection; title: string; detail: string; icon: IconName }[];

function StatCard({ label, icon, value }: DashboardMetric) {
  return (
    <div className="min-w-0 rounded-2xl border border-[#e7dfd4] bg-[#fffdf9] px-4 py-4 shadow-[0_2px_4px_#3f281005]">
      <dt className="flex flex-col items-start gap-2 text-sm leading-tight font-medium text-[#6d5d50]">
        <span className="grid size-9 place-items-center rounded-lg bg-[#f5ebdd] text-[#87512b]"><Icon name={icon} className="size-[18px]" /></span>
        {label}
      </dt>
      <dd className="mt-1.5 text-2xl leading-tight font-semibold tabular-nums">
        {value === null ? <><span aria-hidden="true">—</span><span className="sr-only">Unavailable</span></> : value}
      </dd>
    </div>
  );
}

export function DashboardOverview({ metrics, recent, inventory, alerts, connected = false }: {
  metrics: readonly DashboardMetric[];
  recent?: readonly string[];
  inventory?: readonly string[];
  alerts?: readonly string[];
  connected?: boolean;
}) {
  const href = (section: AdminSection) => connected ? `/admin/${section}` : previewHref(section);
  function rows(items: readonly string[], empty: string) {
    return items.length ? <ul className="divide-y divide-stone-200 px-5 text-sm">{items.map((line, index) => <li key={index} className="py-2.5">{line}</li>)}</ul> : <p className="p-5 text-sm text-stone-600">{empty}</p>;
  }
  return (
    <>
      <PageHeader title="Dashboard" description="An overview of your orders, catalog and stock." />
      {!connected && <AdminNotice><strong className="font-semibold">Store data is unavailable.</strong> Metrics and operational details will appear after the database is connected.</AdminNotice>}
      <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 xl:grid-cols-5">
        {metrics.map((metric) => <StatCard key={metric.label} {...metric} />)}
      </dl>
      <div className="mt-6 grid gap-4 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <SectionCard title="Recent orders" icon="orders" action={<TextAction href={href("orders")}>View orders</TextAction>}>
          {recent ? rows(recent, "No orders yet.") : <UnavailableState title="Order history unavailable" description="Recent orders and their fulfillment status will appear here once order data is connected." icon="orders" />}
        </SectionCard>
        <SectionCard title="Quick actions" icon="dashboard">
          <ul className="grid gap-2 px-4 py-4 sm:grid-cols-2 xl:grid-cols-1 min-[84rem]:grid-cols-2">
            {quickLinks.map(({ view, title, detail, icon }) => (
              <li key={view}>
                <Link href={href(view)} className="flex h-full min-h-14 items-center gap-2.5 rounded-lg border border-[#efe5d9] px-2.5 py-2 hover:bg-[#fbf3e8] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#835027]">
                  <Icon name={icon} className="size-[17px] shrink-0 text-[#87512b]" />
                  <span className="min-w-0">
                    <span className="block text-sm leading-tight font-semibold">{title}</span>
                    <span className="mt-1 block text-xs leading-snug text-[#6d5d50]">{detail}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </SectionCard>
        <SectionCard title="Inventory overview" icon="inventory" action={<TextAction href={href("inventory")}>View inventory</TextAction>}>
          {inventory ? rows(inventory, "No variants yet.") : <UnavailableState title="Stock data unavailable" description="Variant quantities and availability will appear when inventory data is connected." icon="inventory" />}
        </SectionCard>
        <SectionCard title="Low-stock alerts" icon="alert">
          {alerts ? rows(alerts, "No low-stock variants.") : <UnavailableState title="Stock alerts unavailable" description="Variants that need replenishing will appear here once stock monitoring is active." icon="alert" />}
        </SectionCard>
      </div>
    </>
  );
}
