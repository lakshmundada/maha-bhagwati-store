"use client";

import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { AdminNotice, PageHeader, SectionCard, TextAction } from "../ui";
import { ProductImagePreview } from "./product-image-preview";
import { emptyProduct, productCategories, slugFromTitle, textLimits, validateProduct, type ProductFormValues, type TextField } from "./product-model";
import { primaryButton, productInput, secondaryButton } from "./styles";

function ProductField({ name, label, required, error, children }: {
  name: string;
  label: string;
  required?: boolean;
  error?: string;
  children: ReactNode;
}) {
  return (
    <div className="min-w-0">
      <label htmlFor={`product-${name}`} className="mb-1.5 block text-sm font-semibold">{label}{required && <span aria-hidden="true" className="text-[#b91c1c]"> *</span>}</label>
      {children}
      {error && <p id={`product-${name}-error`} className="mt-1.5 text-sm text-[#b91c1c]">{error}</p>}
    </div>
  );
}

export function ProductForm({ initialValues, cancelHref, inventoryHref, saveAction }: {
  initialValues?: ProductFormValues;
  cancelHref: string;
  inventoryHref: string;
  saveAction?: (values: ProductFormValues) => Promise<string | null>;
}) {
  const router = useRouter();
  const [values, setValues] = useState(initialValues ?? emptyProduct);
  const [manualSlug, setManualSlug] = useState(Boolean(initialValues));
  const [validated, setValidated] = useState(false);
  const [showErrors, setShowErrors] = useState(false);
  const [imageState, setImageState] = useState<"none" | "pending" | "ready" | "error">("none");
  const [selectedImage, setSelectedImage] = useState<File>();
  const uploadedImage = useRef<{ file: File; url: string } | null>(null);
  const form = useRef<HTMLFormElement>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string>();
  const initial = initialValues ?? emptyProduct;
  const dirty = imageState === "pending" || imageState === "ready" ||
    (Object.keys(emptyProduct) as (keyof ProductFormValues)[]).some((field) => values[field] !== initial[field]);
  const categories = initial.category && !productCategories.some((category) => category === initial.category)
    ? [...productCategories, initial.category] : productCategories;
  const errors = showErrors ? validateProduct(values, categories) : {};

  useEffect(() => {
    if (!dirty) return;
    function warn(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = true;
    }
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  function update(field: keyof ProductFormValues, value: string | boolean | null) {
    setValidated(false);
    if (field === "slug") setManualSlug(true);
    setValues((current) => ({
      ...current,
      [field]: value,
      ...(field === "title" && !manualSlug && typeof value === "string" ? { slug: slugFromTitle(value) } : {}),
    }));
  }

  function cancel() {
    if (!dirty || window.confirm("Discard the changes in this product preview?")) router.push(cancelHref);
  }

  async function validate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setShowErrors(true);
    const nextErrors = validateProduct(values, categories);
    const firstInvalid = Array.from(form.current?.elements ?? []).find((element) =>
      element instanceof HTMLElement && Object.keys(nextErrors).some((name) => element.id === `product-${name}`));
    if (firstInvalid instanceof HTMLElement) firstInvalid.focus();
    else if (imageState === "error" || imageState === "pending") form.current?.querySelector<HTMLElement>("#product-image-file")?.focus();
    const valid = !Object.keys(nextErrors).length && imageState !== "error" && imageState !== "pending";
    if (!saveAction) { setValidated(valid); return; }
    if (!valid || saving) return;
    setSaving(true);
    setSaveError(undefined);
    try {
      let imageUrl = values.image_url;
      if (selectedImage) {
        if (uploadedImage.current?.file !== selectedImage) {
          const response = await fetch("/admin/images", { method: "POST", body: selectedImage, headers: { "Content-Type": selectedImage.type } });
          const data = await response.json();
          if (!response.ok || typeof data.url !== "string") {
            setSaveError(typeof data.error === "string" ? data.error : "Image could not be uploaded.");
            return;
          }
          uploadedImage.current = { file: selectedImage, url: data.url };
        }
        imageUrl = uploadedImage.current.url;
      }
      const error = await saveAction({ ...values, image_url: imageUrl });
      if (error) setSaveError(error);
      else { router.push(cancelHref); router.refresh(); }
    } catch {
      setSaveError("The product could not be saved. Try again.");
    } finally {
      setSaving(false);
    }
  }

  function field(name: TextField, label: string, { multiline = false, required = false }: { multiline?: boolean; required?: boolean } = {}) {
    const props = {
      id: `product-${name}`,
      value: values[name] ?? "",
      maxLength: textLimits[name],
      required,
      "aria-invalid": Boolean(errors[name]),
      "aria-describedby": errors[name] ? `product-${name}-error` : undefined,
      className: productInput,
      onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
        const value = event.target.value;
        const nullable = name === "description" || name === "allergens" || name === "image_url";
        update(name, nullable && value === "" ? null : value);
      },
    };
    return (
      <ProductField name={name} label={label} required={required} error={errors[name]}>
        {multiline ? <textarea {...props} rows={3} /> : <input {...props} type={name === "image_url" ? "url" : "text"} />}
      </ProductField>
    );
  }

  return (
    <div className="font-sans text-stone-800">
      <PageHeader operational title={initialValues ? (saveAction ? "Edit product" : "Edit example product") : "Add product"}
        description={saveAction ? "Manage catalog and food-label information." : initialValues ? "Review and edit a synthetic record. Changes are discarded when you leave." : "Enter catalog and food-label information for a temporary draft."}
        action={initialValues && <TextAction href={inventoryHref}>Inventory preview</TextAction>} />
      {!saveAction && <AdminNotice>Saving is unavailable until secure catalog access is connected.</AdminNotice>}
      {saveError && <AdminNotice error>{saveError}</AdminNotice>}
      <form ref={form} noValidate onSubmit={validate} className="mt-5 grid gap-4">
        <SectionCard icon="products" title="Basic information">
          <div className="grid gap-4 p-4 sm:p-5 lg:grid-cols-2">
            {field("title", "Product name", { required: true })}
            <div>
              {field("slug", "Product slug", { required: true })}
              <p className="mt-1 text-xs text-stone-600">Generated from the name until edited. Uniqueness is checked during secure integration.</p>
            </div>
            <ProductField name="category" label="Category" required error={errors.category}>
              <select id="product-category" required className={productInput} value={values.category}
                aria-invalid={Boolean(errors.category)} aria-describedby={errors.category ? "product-category-error" : undefined}
                onChange={(event) => update("category", event.target.value)}>
                <option value="">Select a category</option>
                {categories.map((category) => <option key={category}>{category}</option>)}
              </select>
            </ProductField>
            <div className="lg:col-span-2">{field("description", "Product description", { multiline: true })}</div>
          </div>
        </SectionCard>
        <SectionCard icon="info" title="Product and food information">
          <div className="grid gap-4 p-4 sm:grid-cols-2 sm:p-5">
            {field("ingredients", "Ingredients", { multiline: true })}
            {field("allergens", "Allergens", { multiline: true })}
            {field("shelf_life", "Shelf life")}
            {field("fssai_no", "FSSAI number")}
            <label className="inline-flex min-h-11 items-center gap-2.5 text-sm font-semibold">
              <input type="checkbox" checked={values.is_veg} onChange={(event) => update("is_veg", event.target.checked)} className="size-5 accent-[#b45309] focus-visible:outline-2 focus-visible:outline-offset-2" />
              Vegetarian product
            </label>
          </div>
        </SectionCard>
        <SectionCard icon="products" title="Product image">
          <div className="grid gap-4 p-4 sm:p-5">
            {field("image_url", "Existing image URL")}
            <ProductImagePreview hasUrl={Boolean(values.image_url)} clearUrl={() => update("image_url", null)} connected={Boolean(saveAction)}
              onChange={(state, file) => { setImageState(state); setSelectedImage(file); setValidated(false); }} />
          </div>
        </SectionCard>
        <SectionCard icon="inventory" title="Product availability">
          <div className="px-4 py-3 sm:px-5">
            <label className="inline-flex min-h-11 items-center gap-2.5 text-sm font-semibold">
              <input type="checkbox" checked={values.is_active} onChange={(event) => update("is_active", event.target.checked)} className="size-5 accent-[#b45309] focus-visible:outline-2 focus-visible:outline-offset-2" />
              Active on storefront
            </label>
            <p className="mb-2 text-sm text-stone-600">The storefront filters out inactive products. This preview does not change visibility.</p>
          </div>
        </SectionCard>
        {validated && <p role="status" className="rounded-xl border border-green-200 bg-green-50 p-3 text-sm text-[#166534]">Preview validation passed. The draft has not been saved.</p>}
        <div className="flex flex-wrap justify-end gap-2">
          <button type="button" className={secondaryButton} onClick={cancel}>Cancel</button>
          {!saveAction && <button type="submit" className={secondaryButton}>Validate draft</button>}
          <button type={saveAction ? "submit" : "button"} disabled={!saveAction || saving} className={primaryButton}>{saving ? "Saving…" : "Save product"}</button>
        </div>
      </form>
    </div>
  );
}
