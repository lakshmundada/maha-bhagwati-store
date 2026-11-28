"use client";

import Link from "next/link";
import { useState } from "react";
import { AdminNotice, PageHeader, SectionCard, TextAction, UnavailableState } from "../ui";
import { primaryButton, productInput, secondaryButton } from "../products/styles";
import { formatPrice, stockLabels, stockStatus, type InventoryProduct, type InventoryRow, type InventoryState } from "./inventory-model";
import { StockBadge } from "./stock-badge";

const order = new Intl.Collator("en-IN", { numeric: true, sensitivity: "base" });
const columns = "lg:grid-cols-[minmax(0,1.65fr)_minmax(0,1.2fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.15fr)_3rem]";

function VariantList({ rows, threshold, editHref }: {
  rows: readonly InventoryRow[];
  threshold: number;
  editHref: string;
}) {
  return (
    <>
      <div aria-hidden="true" className={`hidden gap-3 bg-stone-50 px-4 py-3 text-xs font-semibold text-stone-600 lg:grid ${columns}`}>
        <span>Product</span><span>Pack size / SKU</span><span>Selling price</span><span>MRP</span><span>Stock quantity</span><span>Action</span>
      </div>
      <ul aria-label="Variant results" className="divide-y divide-stone-200">
        {rows.map(({ product, variant }) => (
          <li key={variant.id} className={`grid grid-cols-2 items-start gap-3 px-4 py-4 text-sm lg:items-center ${columns}`}>
            <div className="col-span-2 min-w-0 break-words lg:col-span-1">
              <p className="font-semibold">{product.title}</p>
              <p className="mt-0.5 text-xs text-stone-600">{product.category}</p>
              {!product.is_active && <p className="mt-1 text-xs font-semibold text-stone-600">Product inactive</p>}
            </div>
            <div className="col-span-2 min-w-0 break-words lg:col-span-1">
              <p className="font-medium"><span className="sr-only">Pack size: </span>{variant.weight_label}</p>
              <p className="font-mono text-xs text-stone-600"><span className="sr-only">SKU: </span>{variant.sku}</p>
            </div>
            <p className="min-w-0 break-words tabular-nums"><span className="block text-xs text-stone-600 lg:sr-only">Selling price</span>{formatPrice(variant.price)}</p>
            <p className="min-w-0 break-words tabular-nums"><span className="block text-xs text-stone-600 lg:sr-only">MRP</span>{formatPrice(variant.mrp)}</p>
            <div className="min-w-0 space-y-1 break-words">
              <p className="tabular-nums">{variant.stock_qty} units</p>
              <StockBadge status={stockStatus(variant.stock_qty, threshold)} />
            </div>
            <Link href={`${editHref}/${encodeURIComponent(variant.id)}`} aria-label={`Edit ${product.title} ${variant.weight_label}`}
              className="inline-flex min-h-11 items-center rounded-lg px-1 font-semibold text-[#92400e] hover:underline focus-visible:outline-2">Edit</Link>
          </li>
        ))}
      </ul>
    </>
  );
}

export function InventoryManager({ state, scope, threshold, createHref, editHref, examplesHref, backHref, examples = false }: {
  state: InventoryState;
  scope?: InventoryProduct;
  threshold: number;
  createHref: string;
  editHref: string;
  examplesHref?: string;
  backHref?: string;
  examples?: boolean;
}) {
  const [query, setQuery] = useState("");
  const [productId, setProductId] = useState("");
  const [category, setCategory] = useState("");
  const [status, setStatus] = useState("");
  const rows = state.status === "ready" ? state.rows.filter(({ product }) => !scope || product.id === scope.id) : null;
  const products = [...new Map(rows?.map(({ product }) => [product.id, product])).values()].sort((a, b) => order.compare(a.title, b.title));
  const categories = [...new Set(products.map(({ category }) => category))].sort(order.compare);
  const search = query.trim().toLowerCase();
  const filtered = rows?.filter(({ product, variant }) =>
    (!productId || product.id === productId) &&
    (!category || product.category === category) &&
    (!status || stockStatus(variant.stock_qty, threshold) === status) &&
    (!search || [product.title, variant.sku, variant.weight_label].some((value) => value.toLowerCase().includes(search)))
  ).sort((a, b) => order.compare(a.product.title, b.product.title) || order.compare(a.variant.weight_label, b.variant.weight_label) ||
    order.compare(a.variant.sku, b.variant.sku) || (a.variant.id < b.variant.id ? -1 : Number(a.variant.id > b.variant.id)));
  const counts = rows?.reduce((totals, { variant }) => {
    totals[stockStatus(variant.stock_qty, threshold)]++;
    return totals;
  }, { in: 0, low: 0, out: 0 });

  return (
    <div className="font-sans text-stone-800">
      <PageHeader operational title={scope ? scope.title : examples ? "Inventory examples" : "Inventory management"}
        description={scope ? `${scope.category} · ${scope.is_active ? "Active product" : "Inactive product"}` : "Review pack sizes, prices and available stock across your catalog."}
        action={<Link href={createHref} className={primaryButton}>Add variant</Link>} />
      {examples && <AdminNotice>Synthetic inventory for development review. Low stock is 1–{threshold} units in this preview.</AdminNotice>}
      {(backHref || examples) && (
        <div className="mt-2 flex flex-wrap gap-x-4">
          {backHref && <TextAction href={backHref}>Back to product</TextAction>}
          {examplesHref && <TextAction href={examplesHref}>{scope ? "All inventory examples" : "Back to inventory"}</TextAction>}
        </div>
      )}
      <dl className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {([
          ["Total variants", rows?.length], ["In-stock variants", counts?.in],
          ["Low-stock variants", counts?.low], ["Out-of-stock variants", counts?.out],
        ] as const).map(([label, count]) => (
          <div key={label} className="min-w-0 rounded-xl border border-stone-200 bg-white p-3 shadow-xs sm:p-4">
            <dt className="text-sm text-stone-600">{label}</dt>
            <dd className="mt-1 text-2xl font-semibold tabular-nums">{count ?? <><span aria-hidden="true">—</span><span className="sr-only">Unavailable</span></>}</dd>
          </div>
        ))}
      </dl>
      <SectionCard title="Variants" icon="inventory" className="mt-5"
        action={!examples && examplesHref && <TextAction href={examplesHref}>View synthetic examples</TextAction>}>
        <fieldset disabled={!rows} className="grid min-w-0 gap-3 border-b border-stone-200 p-4 sm:grid-cols-2 xl:grid-cols-4">
          <legend className="sr-only">Inventory filters</legend>
          <label className="min-w-0 text-sm font-semibold">Search variants
            <input type="search" value={query} placeholder="Product, SKU or pack size" onChange={(event) => setQuery(event.target.value)} className={`${productInput} mt-1.5 disabled:bg-stone-100`} />
          </label>
          {!scope && <>
            <label className="min-w-0 text-sm font-semibold">Product
              <select value={productId} onChange={(event) => setProductId(event.target.value)} className={`${productInput} mt-1.5 disabled:bg-stone-100`}>
                <option value="">All products</option>{products.map(({ id, title }) => <option key={id} value={id}>{title}</option>)}
              </select>
            </label>
            <label className="min-w-0 text-sm font-semibold">Category
              <select value={category} onChange={(event) => setCategory(event.target.value)} className={`${productInput} mt-1.5 disabled:bg-stone-100`}>
                <option value="">All categories</option>{categories.map((name) => <option key={name}>{name}</option>)}
              </select>
            </label>
          </>}
          <label className="min-w-0 text-sm font-semibold">Stock status
            <select value={status} onChange={(event) => setStatus(event.target.value)} className={`${productInput} mt-1.5 disabled:bg-stone-100`}>
              <option value="">All stock statuses</option>{Object.entries(stockLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
            </select>
          </label>
        </fieldset>
        {state.status === "loading" && <p role="status" className="p-6 text-sm text-stone-600">Loading variants…</p>}
        {state.status === "error" && <div className="p-4"><AdminNotice error>Variants could not be loaded. Check the inventory connection and try again.</AdminNotice></div>}
        {state.status === "unavailable" && <UnavailableState icon="inventory" title="Inventory connection unavailable" description="Variant records and stock totals will appear when secure inventory access is connected." />}
        {rows?.length === 0 && <UnavailableState icon="inventory" title="No variants yet" description="Use Add variant to start a pack size draft." />}
        {Boolean(rows?.length) && filtered && <>
          <p role="status" className="border-b border-stone-100 px-4 py-2 text-xs text-stone-600">{filtered.length} of {rows?.length} variants</p>
          {filtered.length ? <VariantList rows={filtered} threshold={threshold} editHref={editHref} /> :
            <div className="grid justify-items-center pb-5">
              <UnavailableState icon="inventory" title="No matching variants" description="Try a different search or reset the filters." />
              <button type="button" className={secondaryButton} onClick={() => { setQuery(""); setProductId(""); setCategory(""); setStatus(""); }}>Reset filters</button>
            </div>}
        </>}
      </SectionCard>
      {examples && !scope && examplesHref && <nav aria-label="Example inventory states" className="mt-4 flex flex-wrap gap-x-3">
        <TextAction href={`${examplesHref}/examples/loading`}>Loading example</TextAction>
        <TextAction href={`${examplesHref}/examples/empty`}>Empty example</TextAction>
        <TextAction href={`${examplesHref}/examples/error`}>Error example</TextAction>
      </nav>}
    </div>
  );
}
