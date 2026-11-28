"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import type { ProductVariant } from "@/types/database";
import { AdminNotice, PageHeader, SectionCard } from "../ui";
import { primaryButton, productInput, secondaryButton } from "../products/styles";
import { parseStock, stockStatus, validateVariant, variantDraft, type InventoryProduct, type VariantDraft } from "./inventory-model";
import { StockBadge } from "./stock-badge";

export function VariantForm({ products, scope, variant, threshold, cancelHref, saveAction }: {
  products: readonly InventoryProduct[];
  scope?: InventoryProduct;
  variant?: ProductVariant;
  threshold: number;
  cancelHref: string;
  saveAction?: (draft: VariantDraft) => Promise<string | null>;
}) {
  const router = useRouter();
  const [draft, setDraft] = useState(() => variantDraft(scope?.id ?? "", variant));
  const [checked, setChecked] = useState(false);
  const [validated, setValidated] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const form = useRef<HTMLFormElement>(null);
  const cancelButton = useRef<HTMLButtonElement>(null);
  const keepButton = useRef<HTMLButtonElement>(null);
  const initial = variantDraft(scope?.id ?? "", variant);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string>();
  const dirty = (Object.keys(initial) as (keyof VariantDraft)[]).some((field) => initial[field] !== draft[field]);
  const errors = checked ? validateVariant(draft, products) : {};
  const proposed = parseStock(draft.stock_qty);
  const delta = variant && proposed !== null ? proposed - variant.stock_qty : null;
  const lockedProduct = scope ?? (variant ? products.find(({ id }) => id === variant.product_id) : undefined);

  useEffect(() => {
    if (!dirty) return;
    function warn(event: BeforeUnloadEvent) { event.preventDefault(); event.returnValue = true; }
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  useEffect(() => {
    if (confirmDiscard) keepButton.current?.focus();
  }, [confirmDiscard]);

  function update(field: keyof VariantDraft, value: string) {
    setDraft((current) => ({ ...current, [field]: value }));
    setValidated(false);
  }

  async function validate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setChecked(true);
    const issues = validateVariant(draft, products);
    const invalid = form.current?.querySelectorAll<HTMLElement>("input, select");
    Array.from(invalid ?? []).find((field) => Object.keys(issues).some((key) => field.id === `variant-${key}`))?.focus();
    const valid = Object.keys(issues).length === 0;
    if (!saveAction) { setValidated(valid); return; }
    if (!valid || saving) return;
    setSaving(true);
    setSaveError(undefined);
    try {
      const error = await saveAction(draft);
      if (error) setSaveError(error);
      else { router.push(cancelHref); router.refresh(); }
    } catch {
      setSaveError("Variant could not be saved.");
    } finally {
      setSaving(false);
    }
  }

  function fieldProps(name: keyof VariantDraft) {
    return {
      id: `variant-${name}`, required: true, value: draft[name],
      "aria-invalid": Boolean(errors[name]),
      "aria-describedby": errors[name] ? `variant-${name}-error` : undefined,
      className: productInput,
    };
  }

  function error(name: keyof VariantDraft) {
    return errors[name] && <p id={`variant-${name}-error`} className="mt-1 text-sm text-[#b91c1c]">{errors[name]}</p>;
  }

  function field(name: Exclude<keyof VariantDraft, "product_id">, label: string, placeholder: string, inputMode: "text" | "decimal" | "numeric" = "text") {
    return (
      <div className="min-w-0">
        <label htmlFor={`variant-${name}`} className="mb-1.5 block text-sm font-semibold">{label} <span aria-hidden="true" className="text-[#b91c1c]">*</span></label>
        <input {...fieldProps(name)} inputMode={inputMode} placeholder={placeholder} onChange={(event) => update(name, event.target.value)}
          onBlur={name === "sku" ? (event) => { if (event.target.value !== event.target.value.trim()) update(name, event.target.value.trim()); } : undefined} />
        {error(name)}
      </div>
    );
  }

  return (
    <div className="font-sans text-stone-800">
      <PageHeader operational title={variant ? (saveAction ? "Edit variant" : "Edit example variant") : "Add variant"} description={saveAction ? "Manage pack size, price, and stock." : variant ? "Review pack size, pricing and stock for this synthetic variant." : "Create a temporary pack-size draft for an example product."} />
      {!saveAction && <AdminNotice>Development preview using synthetic products. Saving and stock updates require secure inventory access.</AdminNotice>}
      {saveError && <AdminNotice error>{saveError}</AdminNotice>}
      <form ref={form} noValidate onSubmit={validate} className="mt-5 grid gap-4">
        <SectionCard icon="products" title="Product and variant">
          <div className="grid gap-4 p-4 sm:p-5 lg:grid-cols-2">
            {lockedProduct ? <div className="lg:col-span-2">
              <p className="text-sm font-semibold">Associated product</p>
              <p className="mt-1 rounded-lg border border-stone-200 bg-stone-50 px-3 py-2.5 text-sm">{lockedProduct.title} · {lockedProduct.category}</p>
            </div> : <div className="lg:col-span-2">
              <label htmlFor="variant-product_id" className="mb-1.5 block text-sm font-semibold">Associated product <span aria-hidden="true" className="text-[#b91c1c]">*</span></label>
              <select {...fieldProps("product_id")} onChange={(event) => update("product_id", event.target.value)}>
                <option value="">Select a product</option>{products.map(({ id, title }) => <option key={id} value={id}>{title}</option>)}
              </select>
              {error("product_id")}
            </div>}
            {field("weight_label", "Pack size", "e.g. 250 g or 1 kg")}
            <div>
              {field("sku", "SKU", "e.g. SPICE-250")}
              <p className="mt-1 text-xs text-stone-600">SKU uniqueness will be checked when the database is connected.</p>
            </div>
          </div>
        </SectionCard>
        <SectionCard icon="revenue" title="Pricing">
          <div className="grid gap-4 p-4 sm:grid-cols-2 sm:p-5">
            {field("price", "Selling price (₹)", "0.00", "decimal")}
            {field("mrp", "MRP (₹)", "0.00", "decimal")}
            <p className="text-xs text-stone-600 sm:col-span-2">Preview amounts use INR and up to two decimal places. Selling price must be at or below MRP.</p>
          </div>
        </SectionCard>
        <SectionCard icon="inventory" title="Stock quantity">
          <div className="grid gap-4 p-4 sm:p-5 md:grid-cols-2">
            <div>
              {field("stock_qty", variant ? "Proposed stock (units)" : "Initial stock (units)", "0", "numeric")}
              <p className="mt-1 text-xs text-stone-600">Preview low-stock threshold: {threshold} units. Product activation is managed separately.</p>
            </div>
            <div className="rounded-xl border border-stone-200 bg-stone-50 p-3 text-sm">
              <dl className="grid gap-2" aria-live="polite">
                {variant && <div className="flex justify-between gap-3"><dt>Current stock</dt><dd>{variant.stock_qty} units</dd></div>}
                <div className="flex justify-between gap-3"><dt>Proposed stock</dt><dd>{proposed === null ? "—" : `${proposed} units`}</dd></div>
                {variant && <div className="flex justify-between gap-3"><dt>Change</dt><dd>{delta === null ? "—" : delta === 0 ? "No change" : `${delta > 0 ? "+" : "−"}${Math.abs(delta)} units`}</dd></div>}
                <div className="flex justify-between gap-3"><dt>Resulting status</dt><dd>{proposed === null ? "—" : <StockBadge status={stockStatus(proposed, threshold)} />}</dd></div>
              </dl>
            </div>
          </div>
        </SectionCard>
        {validated && <p role="status" className="rounded-xl border border-green-200 bg-green-50 p-3 text-sm text-[#166534]">Preview validation passed. The variant draft has not been saved.</p>}
        {confirmDiscard && <div role="group" aria-labelledby="variant-discard-message" className="rounded-xl border border-amber-200 bg-amber-50 p-4">
          <p id="variant-discard-message" className="text-sm font-semibold">Discard the changes in this variant preview?</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" ref={keepButton} className={secondaryButton} onClick={() => { setConfirmDiscard(false); cancelButton.current?.focus(); }}>Keep editing</button>
            <button type="button" className={primaryButton} onClick={() => router.push(cancelHref)}>Discard draft</button>
          </div>
        </div>}
        <div className="flex flex-wrap justify-end gap-2">
          <button type="button" ref={cancelButton} className={secondaryButton} onClick={() => {
            if (dirty) setConfirmDiscard(true);
            else router.push(cancelHref);
          }}>Cancel</button>
          {!saveAction && <button type="submit" className={secondaryButton}>Validate draft</button>}
          <button type={saveAction ? "submit" : "button"} disabled={!saveAction || saving} className={primaryButton}>{saving ? "Saving…" : "Save variant"}</button>
        </div>
      </form>
    </div>
  );
}
