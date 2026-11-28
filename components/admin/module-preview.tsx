import { adminSections, previewHref, type AdminSection } from "./navigation";
import { PageHeader, SectionCard, TextAction, UnavailableState } from "./ui";

const modules = {
  orders: {
    description: "Review payment, fulfillment and courier tracking across customer orders.",
    action: null,
    section: "Order queue",
    pending: "The queue will show orders once the order service is connected.",
  },
  shipping: {
    description: "Manage delivery zones, charges and serviceability.",
    action: "Add shipping rule",
    section: "Delivery rules",
    pending: "Delivery zones and charges will appear after shipping rules are connected.",
  },
  settings: {
    description: "Review business settings for the store.",
    action: "Save settings",
    section: "Store settings",
    pending: "Editable settings will appear when authorized settings access is available.",
  },
  account: {
    description: "Review the sign-in interface for future administrator accounts.",
    action: null,
    section: "Administrator session",
    pending: "Administrator identity and sign-out will be available after Supabase Auth is connected.",
  },
} satisfies Record<Exclude<AdminSection, "dashboard" | "products" | "inventory">, {
  description: string;
  action: string | null;
  section: string;
  pending: string;
}>;

type Module = Exclude<(typeof adminSections)[number], { id: "dashboard" | "products" | "inventory" }>;

export function ModulePreview({ item }: { item: Module }) {
  const { description, action, section, pending } = modules[item.id];

  return (
    <>
      <PageHeader title={item.title} description={description} action={
        action ? <button type="button" disabled className="min-h-11 rounded-lg border border-[#e7dfd4] bg-[#ede7df] px-4 text-sm font-semibold text-[#69594c] disabled:cursor-not-allowed">{action}</button>
          : item.id === "account" ? <TextAction href={previewHref("login")}>Preview sign-in</TextAction> : undefined
      } />
      <SectionCard title={section} icon={item.icon}>
        <UnavailableState title={item.id === "account" ? "Authentication is disconnected" : "Pending integration"} description={pending} icon={item.icon} />
      </SectionCard>
    </>
  );
}
