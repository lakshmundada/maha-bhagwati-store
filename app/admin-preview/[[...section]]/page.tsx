import { Suspense } from "react";
import { notFound } from "next/navigation";
import { AdminShell } from "@/components/admin/admin-shell";
import { DashboardOverview } from "@/components/admin/dashboard";
import { LoginForm } from "@/components/admin/login-form";
import { InventoryPreview, productInventoryHref } from "@/components/admin/inventory/preview";
import { ModulePreview } from "@/components/admin/module-preview";
import { adminSections, previewHref } from "@/components/admin/navigation";
import { exampleProducts } from "@/components/admin/products/preview-examples";
import { ProductForm } from "@/components/admin/products/product-form";
import { ProductManager } from "@/components/admin/products/product-manager";
import { PageHeader, TextAction } from "@/components/admin/ui";
import { OrdersPreview } from "@/components/admin/orders-preview";
import { ShippingPreview } from "@/components/admin/shipping-preview";
import type { AdminOrder } from "@/lib/commerce/orders";
import type { ShippingRule } from "@/lib/commerce/shipping";

const shippingExample: ShippingRule = { id: "example-north", region: "Example region", prefix: "110", chargePaise: 5000, priority: 10, enabled: true };
const orderExample: AdminOrder = {
  reference: "EXAMPLE-ORDER", fulfillment: "PACKED", payment: "PAID",
  customer: { name: "Example customer", email: "customer@example.test", phone: "Example phone", address: "Example delivery address" },
  items: [{ id: "sample-spice-100", title: "Example Spice Blend", pack: "100 g", quantity: 2, unitPaise: 12000 }],
  subtotalPaise: 24000, shippingPaise: 5000, totalPaise: 29000,
};

const previewMetrics = [
  { label: "Total revenue", icon: "revenue", value: null },
  { label: "Total orders", icon: "orders", value: null },
  { label: "Pending orders", icon: "clock", value: null },
  { label: "Active products", icon: "products", value: null },
  { label: "Low-stock variants", icon: "alert", value: null },
] as const;

export default function AdminPreviewPage({ params }: PageProps<"/admin-preview/[[...section]]">) {
  // This route has no authorization layer. Check before React can stream preview content.
  if (process.env.NODE_ENV !== "development") notFound();

  return (
    <Suspense fallback={<p className="p-6 text-sm" role="status">Loading admin preview…</p>}>
      <PreviewContent params={params} />
    </Suspense>
  );
}

async function PreviewContent({ params }: Pick<PageProps<"/admin-preview/[[...section]]">, "params">) {
  const { section = [] } = await params;
  if (section[0] === "products") return <ProductsPreview segments={section.slice(1)} />;
  if (section[0] === "inventory") return <InventoryPreview segments={section.slice(1)} />;
  if (section[0] === "shipping" || section[0] === "orders") {
    const view = section[0];
    const examples = section.length === 2 && section[1] === "examples";
    if (section.length > 1 && !examples) notFound();
    const base = previewHref(view);
    return (
      <AdminShell active={view} title={view === "shipping" ? "Shipping" : "Orders"}>
        {view === "shipping" ? <ShippingPreview key={String(examples)} rules={examples ? [shippingExample] : undefined} examplesHref={examples ? base : `${base}/examples`} /> :
          <OrdersPreview key={String(examples)} orders={examples ? [orderExample] : undefined} exampleHref={examples ? base : `${base}/examples`} />}
      </AdminShell>
    );
  }
  if (section.length > 1) notFound();

  const [slug = "dashboard"] = section;
  if (slug === "login") {
    return (
      <AdminShell active="account" title="Sign-in preview">
        <PageHeader title="Administrator sign-in" description="Preview the sign-in screen for store administrators." action={<TextAction href={previewHref("account")}>Back to account</TextAction>} />
        <div className="max-w-md"><LoginForm /></div>
      </AdminShell>
    );
  }

  const item = adminSections.find(({ id }) => id === slug);
  if (!item || item.id === "products" || item.id === "inventory" || item.id === "orders" || item.id === "shipping") notFound();

  return (
    <AdminShell active={item.id} title={item.title}>
      {item.id === "dashboard" ? <DashboardOverview metrics={previewMetrics} /> : <ModulePreview item={item} />}
    </AdminShell>
  );
}

function ProductsPreview({ segments }: { segments: string[] }) {
  const base = previewHref("products");
  const examplesHref = `${base}/examples`;
  const createHref = `${base}/new`;
  const [view, id] = segments;
  const inventoryHref = previewHref("inventory");

  if (segments.length === 2 && view === "edit") {
    const example = exampleProducts.find(({ product }) => product.id === id);
    if (!example) notFound();
    return (
      <AdminShell active="products" title="Edit example product">
        <ProductForm key={example.product.id} initialValues={example.product} cancelHref={examplesHref} inventoryHref={productInventoryHref(example.product.id)} />
      </AdminShell>
    );
  }
  if (segments.length === 1 && view === "new") {
    return (
      <AdminShell active="products" title="Add product">
        <ProductForm cancelHref={base} inventoryHref={inventoryHref} />
      </AdminShell>
    );
  }
  const examples = segments.length === 1 && view === "examples";
  if (segments.length && !examples) notFound();
  return (
    <AdminShell active="products" title={examples ? "Product examples" : "Products"}>
      <ProductManager key={String(examples)} state={examples ? { status: "ready", rows: exampleProducts } : { status: "unavailable" }}
        createHref={createHref} examplesHref={examples ? base : examplesHref}
        editBaseHref={examples ? `${base}/edit` : undefined} examples={examples} />
    </AdminShell>
  );
}
