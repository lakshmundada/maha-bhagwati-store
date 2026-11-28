import { notFound } from "next/navigation";
import { AdminShell } from "../admin-shell";
import { previewHref } from "../navigation";
import { exampleProducts } from "../products/preview-examples";
import { InventoryManager } from "./inventory-manager";
import { previewLowStock, type InventoryRow, type InventoryState } from "./inventory-model";
import { VariantForm } from "./variant-form";

const base = previewHref("inventory");
const products = exampleProducts.map(({ product }) => product);
const rows: InventoryRow[] = exampleProducts.flatMap(({ product, variants }) => variants.map((variant) => ({ product, variant })));

export function productInventoryHref(productId: string) {
  return `${base}/product/${encodeURIComponent(productId)}`;
}

export function InventoryPreview({ segments }: { segments: string[] }) {
  const [view, id, action] = segments;
  const editHref = `${base}/edit`;
  const examplesHref = `${base}/examples`;
  const threshold = previewLowStock;

  if (view === "edit" && segments.length === 2) {
    const row = rows.find(({ variant }) => variant.id === id);
    if (!row) notFound();
    return (
      <AdminShell active="inventory" title="Edit variant">
        <VariantForm key={row.variant.id} products={products} scope={row.product} variant={row.variant} threshold={threshold} cancelHref={productInventoryHref(row.product.id)} />
      </AdminShell>
    );
  }

  const scope = view === "product" ? products.find((product) => product.id === id) : undefined;
  const scopedHref = scope ? productInventoryHref(scope.id) : null;
  if ((view === "new" && segments.length === 1) || (scope && action === "new" && segments.length === 3)) {
    return (
      <AdminShell active="inventory" title="Add variant">
        <VariantForm key={scope?.id ?? "new"} products={products} scope={scope} threshold={threshold} cancelHref={scopedHref ?? base} />
      </AdminShell>
    );
  }

  let state: InventoryState = { status: "unavailable" };
  if (view === "examples" && segments.length <= 2) {
    switch (id) {
      case "loading": state = { status: "loading" }; break;
      case "error": state = { status: "error" }; break;
      case "empty": state = { status: "ready", rows: [] }; break;
      case undefined: state = { status: "ready", rows }; break;
      default: notFound();
    }
  } else if (scope && segments.length === 2) {
    state = { status: "ready", rows };
  } else if (segments.length) {
    notFound();
  }

  const examples = view === "examples" || Boolean(scope);
  return (
    <AdminShell active="inventory" title={scope?.title ?? (examples ? "Inventory examples" : "Inventory")}>
      <InventoryManager key={segments.join("/")} state={state} scope={scope} threshold={threshold} editHref={editHref}
        createHref={`${scopedHref ?? base}/new`} examples={examples}
        examplesHref={scope || !examples ? examplesHref : base}
        backHref={scope && `${previewHref("products")}/edit/${encodeURIComponent(scope.id)}`} />
    </AdminShell>
  );
}
