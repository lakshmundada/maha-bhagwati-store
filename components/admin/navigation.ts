import type { IconName } from "./icons";

export const adminSections = [
  { id: "dashboard", title: "Dashboard", icon: "dashboard" },
  { id: "products", title: "Products", icon: "products" },
  { id: "inventory", title: "Inventory", icon: "inventory" },
  { id: "orders", title: "Orders", icon: "orders" },
  { id: "shipping", title: "Shipping", icon: "shipping" },
  { id: "settings", title: "Settings", icon: "settings" },
  { id: "account", title: "Account", icon: "account" },
] as const satisfies readonly { id: string; title: string; icon: IconName }[];

export type AdminSection = (typeof adminSections)[number]["id"];
export type AdminView = AdminSection | "login";

export function previewHref(view: AdminView) {
  return view === "dashboard" ? "/admin-preview" : `/admin-preview/${view}`;
}
