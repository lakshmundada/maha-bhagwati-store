import type { Product, ProductVariant } from "@/types/database";

export type InventoryProduct = Pick<Product, "id" | "title" | "category" | "is_active">;
export type InventoryRow = { product: InventoryProduct; variant: ProductVariant };
export type InventoryState =
  | { status: "loading" | "unavailable" | "error" }
  | { status: "ready"; rows: readonly InventoryRow[] };

export const previewLowStock = 5;
export const stockLabels = { in: "In stock", low: "Low stock", out: "Out of stock" } as const;
export type StockStatus = keyof typeof stockLabels;

export function stockStatus(quantity: number, threshold: number): StockStatus {
  if (quantity === 0) return "out";
  return quantity <= threshold ? "low" : "in";
}

export const formatPrice = new Intl.NumberFormat("en-IN", {
  style: "currency", currency: "INR", minimumFractionDigits: 0, maximumFractionDigits: 2,
}).format;

export type VariantDraft = {
  product_id: string;
  weight_label: string;
  sku: string;
  price: string;
  mrp: string;
  stock_qty: string;
};

export function variantDraft(productId: string, variant?: ProductVariant): VariantDraft {
  return {
    product_id: variant?.product_id ?? productId,
    weight_label: variant?.weight_label ?? "",
    sku: variant?.sku ?? "",
    price: variant ? String(variant.price) : "",
    mrp: variant ? String(variant.mrp) : "",
    stock_qty: variant ? String(variant.stock_qty) : "",
  };
}

export function parseStock(raw: string) {
  const value = raw.trim();
  const number = Number(value);
  return /^\d+$/.test(value) && Number.isSafeInteger(number) ? number : null;
}

// Compare preview decimals exactly without choosing units for database storage.
function priceHundredths(raw: string) {
  const value = raw.trim();
  if (value.length > 18 || !/^\d+(?:\.\d{1,2})?$/.test(value) || !Number.isFinite(Number(value))) return null;
  const [whole, fraction = ""] = value.split(".");
  return BigInt(whole + fraction.padEnd(2, "0"));
}

export function validateVariant(draft: VariantDraft, products: readonly InventoryProduct[]) {
  const errors: Partial<Record<keyof VariantDraft, string>> = {};
  if (!products.some(({ id }) => id === draft.product_id)) errors.product_id = "Select an associated product.";
  if (!draft.weight_label.trim() || draft.weight_label.trim().length > 40) errors.weight_label = "Enter a pack size of 1–40 characters, such as 250 g.";
  if (!draft.sku.trim() || draft.sku.trim().length > 64) errors.sku = "Enter a SKU of 1–64 characters.";

  const price = priceHundredths(draft.price);
  const mrp = priceHundredths(draft.mrp);
  const priceError = "Enter a nonnegative amount with up to two decimal places (18 characters maximum).";
  if (price === null) errors.price = priceError;
  if (mrp === null) errors.mrp = priceError;
  if (price !== null && mrp !== null && price > mrp) errors.price = "Selling price must be at or below MRP.";
  if (parseStock(draft.stock_qty) === null) errors.stock_qty = "Enter a nonnegative whole number within the safe integer range.";
  return errors;
}
