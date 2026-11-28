"use client";

import Link from "next/link";
import { useState } from "react";
import { Icon } from "../icons";
import { AdminNotice, PageHeader, SectionCard, TextAction, UnavailableState } from "../ui";
import { productCategories, productImageUrl, type ProductListRow, type ProductListState } from "./product-model";
import { primaryButton, productInput, secondaryButton } from "./styles";

const titleOrder = new Intl.Collator("en-IN", { sensitivity: "base", numeric: true });
const money = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2, minimumFractionDigits: 0 });

function PriceRange({ variants }: Pick<ProductListRow, "variants">) {
  if (!variants.length) return "—";
  const prices = variants.map(({ price }) => price);
  const low = Math.min(...prices);
  const high = Math.max(...prices);
  return low === high ? money.format(low) : `${money.format(low)} – ${money.format(high)}`;
}

function ProductList({ rows, editBaseHref }: { rows: readonly ProductListRow[]; editBaseHref?: string }) {
  const grid = "grid gap-3 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_70px_minmax(0,1fr)_86px_64px] lg:items-center";
  return (
    <>
      <div aria-hidden="true" className={`${grid} hidden bg-stone-50 px-5 py-3 text-xs font-semibold text-stone-600 lg:grid`}>
        <span>Product</span><span>Category</span><span>Variants</span><span>Price range</span><span>Status</span><span>Actions</span>
      </div>
      <ul aria-label="Product results" className="divide-y divide-stone-200">
        {rows.map(({ product, variants }) => {
          const image = product.image_url && productImageUrl(product.image_url);
          return (
            <li key={product.id} className={`${grid} grid-cols-2 px-4 py-4 text-sm sm:px-5`}>
              <div className="col-span-2 flex min-w-0 items-center gap-3 lg:col-span-1">
                {image ? (
                  // eslint-disable-next-line @next/next/no-img-element -- Catalog URLs may come from unverified hosts.
                  <img src={image} alt="" loading="lazy" referrerPolicy="no-referrer" className="size-11 shrink-0 rounded-lg border border-stone-200 object-cover" />
                ) : <span className="grid size-11 shrink-0 place-items-center rounded-lg bg-amber-50 text-[#92400e]"><Icon name="products" /></span>}
                <div className="min-w-0 break-words">
                  <p className="font-semibold">{product.title}</p>
                  <p className="mt-0.5 font-mono text-xs text-stone-600">{product.slug}</p>
                </div>
              </div>
              <div><span className="block text-xs text-stone-600 lg:sr-only">Category</span><span className="break-words">{product.category}</span></div>
              <div><span className="block text-xs text-stone-600 lg:sr-only">Variants</span>{variants.length}</div>
              <div><span className="block text-xs text-stone-600 lg:sr-only">Price range</span><PriceRange variants={variants} /></div>
              <div><span className="sr-only">Status</span><span className={`inline-block rounded-full px-2 py-0.5 text-xs font-semibold ${product.is_active ? "bg-green-50 text-[#15803d]" : "bg-stone-100 text-stone-700"}`}>{product.is_active ? "Active" : "Inactive"}</span></div>
              {editBaseHref && <Link className="inline-flex min-h-11 items-center rounded-lg px-1 font-semibold text-[#92400e] hover:underline focus-visible:outline-2" href={`${editBaseHref}/${encodeURIComponent(product.id)}`} aria-label={`Edit ${product.title}`}>Edit</Link>}
            </li>
          );
        })}
      </ul>
    </>
  );
}

export function ProductManager({ state, createHref, examplesHref, editBaseHref, examples = false }: {
  state: ProductListState;
  createHref: string;
  examplesHref?: string;
  editBaseHref?: string;
  examples?: boolean;
}) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [status, setStatus] = useState("");
  const rows = state.status === "ready" ? state.rows : null;
  const categories = [...new Set([...productCategories, ...(rows?.map(({ product }) => product.category) ?? [])])].sort(titleOrder.compare);
  const needle = query.trim().toLowerCase();
  const filtered = rows?.filter(({ product }) =>
    (!category || product.category === category) &&
    (!status || product.is_active === (status === "active")) &&
    (!needle || [product.title, product.slug, product.category].some((field) => field.toLowerCase().includes(needle)))
  ).sort((a, b) => titleOrder.compare(a.product.title, b.product.title) || (a.product.id < b.product.id ? -1 : Number(a.product.id > b.product.id)));
  const activeCount = rows?.filter(({ product }) => product.is_active).length;
  const metrics = [
    ["Total products", rows?.length],
    ["Active products", activeCount],
    ["Inactive products", rows && activeCount !== undefined ? rows.length - activeCount : undefined],
  ] as const;

  return (
    <div className="font-sans text-stone-800">
      <PageHeader operational title={examples ? "Product examples" : "Products"} description={examples ? "Try search, filters and editing with synthetic records." : "Manage catalog information and storefront visibility."}
        action={<Link href={createHref} className={primaryButton}>Add product</Link>} />
      {examples && <AdminNotice>These records and prices are synthetic examples for development review.</AdminNotice>}
      <dl className={`grid gap-3 sm:grid-cols-3 ${examples ? "mt-4" : ""}`}>
        {metrics.map(([label, value]) => (
          <div key={label} className="flex items-center justify-between gap-3 rounded-xl border border-stone-200 bg-white px-4 py-3 shadow-xs sm:block sm:p-4">
            <dt className="text-sm font-medium text-stone-600">{label}</dt>
            <dd className="text-2xl font-semibold tabular-nums sm:mt-2">{value ?? <><span aria-hidden="true">—</span><span className="sr-only">Unavailable</span></>}</dd>
          </div>
        ))}
      </dl>
      <SectionCard title="Product catalog" icon="products" className="mt-5" action={examplesHref && <TextAction href={examplesHref}>{examples ? "Back to products" : "View synthetic examples"}</TextAction>}>
        <fieldset disabled={!rows} className="grid min-w-0 gap-3 border-b border-stone-200 px-4 py-4 sm:grid-cols-2 sm:px-5 xl:grid-cols-[2fr_1fr_1fr]">
          <legend className="sr-only">Catalog filters</legend>
          <label className="block min-w-0 text-sm font-semibold sm:col-span-2 xl:col-span-1">Search products
            <input className={`${productInput} mt-1.5 disabled:bg-stone-100`} type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Name, slug or category" />
          </label>
          <label className="block min-w-0 text-sm font-semibold">Category
            <select className={`${productInput} mt-1.5 disabled:bg-stone-100`} value={category} onChange={(event) => setCategory(event.target.value)}>
              <option value="">All categories</option>
              {categories.map((name) => <option key={name}>{name}</option>)}
            </select>
          </label>
          <label className="block min-w-0 text-sm font-semibold">Status
            <select className={`${productInput} mt-1.5 disabled:bg-stone-100`} value={status} onChange={(event) => setStatus(event.target.value)}>
              <option value="">All statuses</option><option value="active">Active</option><option value="inactive">Inactive</option>
            </select>
          </label>
        </fieldset>
        {state.status === "loading" && <p className="p-6 text-sm text-stone-600" role="status">Loading products…</p>}
        {state.status === "error" && <div className="p-4"><AdminNotice error>Products could not be loaded. Try again after checking the catalog connection.</AdminNotice></div>}
        {state.status === "unavailable" && <UnavailableState icon="products" title="Catalog connection unavailable" description="Product records and counts will appear once secure catalog access is connected." />}
        {rows?.length === 0 && <UnavailableState icon="products" title="No products yet" description="Use Add product to start a product draft." />}
        {Boolean(rows?.length) && filtered && (
          <>
            <p role="status" className="border-b border-stone-100 px-4 py-2 text-xs text-stone-600 sm:px-5">{filtered.length} of {rows?.length} products</p>
            {filtered.length ? <ProductList rows={filtered} editBaseHref={editBaseHref} /> : (
              <div className="grid justify-items-center pb-5">
                <UnavailableState icon="products" title="No matching products" description="Try a different search or reset the filters." />
                <button type="button" className={secondaryButton} onClick={() => { setQuery(""); setCategory(""); setStatus(""); }}>Reset filters</button>
              </div>
            )}
          </>
        )}
      </SectionCard>
    </div>
  );
}
