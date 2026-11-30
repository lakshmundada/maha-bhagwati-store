import { Suspense, type ReactNode } from "react";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { AdminShell } from "@/components/admin/admin-shell";
import { DashboardOverview } from "@/components/admin/dashboard";
import { ProductForm } from "@/components/admin/products/product-form";
import { ProductManager } from "@/components/admin/products/product-manager";
import { InventoryManager } from "@/components/admin/inventory/inventory-manager";
import { VariantForm } from "@/components/admin/inventory/variant-form";
import { previewLowStock } from "@/components/admin/inventory/inventory-model";
import { adminSections } from "@/components/admin/navigation";
import { AdminNotice, PageHeader, SectionCard } from "@/components/admin/ui";
import { catalogProduct } from "@/lib/commerce/catalog";
import { requireAdminEnabled, requireAdministrator } from "@/lib/supabase/admin";
import { logoutAdministrator } from "../actions";
import { saveProduct, saveVariant } from "../catalog-actions";
import { LiveShipping, LiveOrders } from "../operations";

const uuid = /^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i;
type Client = Awaited<ReturnType<typeof requireAdministrator>>["client"];

export default function AdministratorPage({ params, searchParams }: PageProps<"/admin/[[...section]]">) {
  requireAdminEnabled();
  return <Suspense fallback={<p role="status" className="p-6">Verifying administrator access…</p>}><AdminContent params={params} searchParams={searchParams} /></Suspense>;
}

async function AdminContent({ params, searchParams }: Pick<PageProps<"/admin/[[...section]]">, "params" | "searchParams">) {
  await connection();
  const [{ section = [] }, { client, user }] = await Promise.all([params, requireAdministrator()]);
  const [slug = "dashboard", view, id] = section;
  const item = adminSections.find(({ id }) => id === slug);
  if (!item) notFound();
  if (section.length > 1 && slug !== "products" && slug !== "inventory") notFound();
  let content: ReactNode;
  switch (slug) {
    case "dashboard": content = <LiveDashboard client={client} />; break;
    case "products": content = await productsView(client, view, id, section.length); break;
    case "inventory": content = await inventoryView(client, view, id, section.length); break;
    case "shipping": content = <LiveShipping client={client} />; break;
    case "orders": content = <LiveOrders client={client} query={await searchParams} />; break;
    case "settings": content = <><PageHeader title="Settings" description="Store and delivery configuration" /><SectionCard icon="settings" title="Maha Bhagwati"><p className="p-4">Manage approved rates in Shipping. Checkout remains gated until delivery coverage and currency are confirmed.</p></SectionCard></>; break;
    case "account": content = <><PageHeader title="Account" description="Verified administrator session" /><SectionCard icon="account" title="Administrator"><div className="space-y-4 p-4"><p>{user.email}</p><form action={logoutAdministrator}><button className="rounded-lg bg-amber-800 px-4 py-2 text-white">Sign out</button></form></div></SectionCard></>; break;
    default: notFound();
  }
  return <AdminShell connected active={item.id} title={item.title}>{content}</AdminShell>;
}

async function productsView(client: Client, view: string | undefined, id: string | undefined, length: number) {
  if (view === "new" && length === 2) return <ProductForm cancelHref="/admin/products" inventoryHref="/admin/inventory" saveAction={saveProduct.bind(null, null)} />;
  if (view === "edit" && length === 3 && id && uuid.test(id)) {
    const { data, error } = await client.from("products").select("*, product_variants(*)").eq("id", id).maybeSingle();
    if (error) return <AdminNotice error>The product could not be loaded.</AdminNotice>;
    if (!data) notFound();
    return <ProductForm key={id} initialValues={catalogProduct(data)} cancelHref="/admin/products"
      inventoryHref={`/admin/inventory/product/${id}`} saveAction={saveProduct.bind(null, id)} />;
  }
  if (view) notFound();
  const { data, error } = await client.from("products").select("*, product_variants(*)").order("title").limit(250);
  const rows = data?.map(catalogProduct).map((product) => ({ product, variants: product.product_variants }));
  return <ProductManager state={error || !rows ? { status: "error" } : { status: "ready", rows }} createHref="/admin/products/new" editBaseHref="/admin/products/edit" />;
}

async function inventoryView(client: Client, view: string | undefined, id: string | undefined, length: number) {
  if (view && !((view === "new" && (length === 2 || length === 3 && id && uuid.test(id))) ||
    ((view === "edit" || view === "product") && length === 3 && id && uuid.test(id)))) notFound();
  if (process.env.MB_INR_UNITS_CONFIRMED !== "true") return <AdminNotice>Confirm stored catalog amounts are in INR rupees before opening variant management.</AdminNotice>;
  const { data, error } = await client.from("products").select("*, product_variants(*)").order("title").limit(250);
  if (error || !data) return <AdminNotice error>Inventory could not be loaded.</AdminNotice>;
  const products = data.map(catalogProduct);
  const rows = products.flatMap((product) => product.product_variants.map((variant) => ({ product, variant })));
  if (view === "new") {
    const scope = id ? products.find((product) => product.id === id) : undefined;
    if (id && !scope) notFound();
    return <VariantForm key={id ?? "new"} scope={scope} products={products} threshold={previewLowStock}
      cancelHref={id ? `/admin/inventory/product/${id}` : "/admin/inventory"} saveAction={saveVariant.bind(null, null, null)} />;
  }
  if (view === "edit") {
    const row = rows.find(({ variant }) => variant.id === id);
    if (!row) notFound();
    return <VariantForm key={id} scope={row.product} products={products} variant={row.variant} threshold={previewLowStock}
      cancelHref={`/admin/inventory/product/${row.product.id}`} saveAction={saveVariant.bind(null, row.variant.id, row.variant.stock_qty)} />;
  }
  const scope = view === "product" ? products.find((product) => product.id === id) : undefined;
  if (view && !scope) notFound();
  return <InventoryManager key={id ?? "all"} state={{ status: "ready", rows }} scope={scope} threshold={previewLowStock}
    createHref={scope ? `/admin/inventory/new/${scope.id}` : "/admin/inventory/new"}
    editHref="/admin/inventory/edit" backHref={scope && `/admin/products/edit/${scope.id}`} />;
}

async function LiveDashboard({ client }: { client: Client }) {
  const [orders, pending, products, low, latest, stock] = await Promise.all([
    client.from("orders").select("id", { count: "exact", head: true }),
    client.from("orders").select("id", { count: "exact", head: true }).eq("order_status", "PENDING_APPROVAL"),
    client.from("products").select("id", { count: "exact", head: true }).eq("is_active", true),
    client.from("product_variants").select("id", { count: "exact", head: true }).gt("stock_qty", 0).lte("stock_qty", previewLowStock),
    client.from("orders").select("order_number,order_status").order("created_at", { ascending: false }).limit(5),
    client.from("product_variants").select("sku,stock_qty").order("stock_qty").order("sku").limit(10),
  ]);
  const count = (result: { count: number | null; error: unknown }) => result.error ? null : result.count?.toLocaleString("en-IN") ?? null;
  return <>
    {[orders, pending, products, low, latest, stock].some((result) => result.error) && <AdminNotice error>Some dashboard data could not be loaded.</AdminNotice>}
    <DashboardOverview connected metrics={[
      { label: "Total revenue", icon: "revenue", value: null },
      { label: "Total orders", icon: "orders", value: count(orders) },
      { label: "Pending orders", icon: "clock", value: count(pending) },
      { label: "Active products", icon: "products", value: count(products) },
      { label: "Low-stock variants", icon: "alert", value: count(low) },
    ]} recent={latest.data?.map((row) => `${row.order_number} · ${row.order_status ?? "Status unavailable"}`)}
    inventory={stock.data?.map((row) => `${row.sku} · ${row.stock_qty} units`)}
    alerts={low.count !== null && stock.data && low.count > stock.data.filter((row) => row.stock_qty > 0 && row.stock_qty <= previewLowStock).length ? undefined :
      stock.data?.filter((row) => row.stock_qty > 0 && row.stock_qty <= previewLowStock).map((row) => `${row.sku} · ${row.stock_qty} units`)} />
  </>;
}
