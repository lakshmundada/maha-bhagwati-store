import type { Product, ProductVariant } from "@/types/database";

export const productCategories = ["Dry Masalas", "Wet Chutneys", "Pickles", "Combo Packs"] as const;

export type ProductFormValues = Omit<Product, "id" | "created_at">;
export type ProductListRow = {
  product: ProductFormValues & Pick<Product, "id">;
  variants: readonly Pick<ProductVariant, "price">[];
};

export type ProductListState =
  | { status: "loading" | "unavailable" | "error" }
  | { status: "ready"; rows: readonly ProductListRow[] };

export const emptyProduct: ProductFormValues = {
  title: "",
  slug: "",
  category: "",
  description: null,
  ingredients: "",
  allergens: null,
  shelf_life: "",
  fssai_no: "",
  is_veg: false,
  image_url: null,
  is_active: false,
};

export const textLimits = {
  title: 120,
  slug: 120,
  description: 2000,
  ingredients: 1000,
  allergens: 500,
  shelf_life: 100,
  fssai_no: 32,
  image_url: 2048,
} as const;

export type TextField = keyof typeof textLimits;
export type FormErrors = Partial<Record<TextField | "category", string>>;

export function slugFromTitle(title: string) {
  return title.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase()
    .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")
    .slice(0, textLimits.slug).replace(/-$/, "");
}

export function productImageUrl(value: string) {
  try {
    const url = new URL(value);
    return (url.protocol === "https:" || url.protocol === "http:") &&
      !url.username && !url.password ? url.href : null;
  } catch {
    return null;
  }
}

export function validateProduct(values: ProductFormValues, categories: readonly string[]): FormErrors {
  const errors: FormErrors = {};
  if (!values.title.trim()) errors.title = "Enter a product name.";
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(values.slug.trim())) {
    errors.slug = "Use lowercase letters and numbers separated by single hyphens.";
  }
  if (!categories.includes(values.category)) errors.category = "Select a product category.";

  for (const field of Object.keys(textLimits) as TextField[]) {
    if ((values[field]?.trim().length ?? 0) > textLimits[field]) {
      errors[field] = `Use ${textLimits[field]} characters or fewer.`;
    }
  }
  const image = values.image_url?.trim();
  if (image && !productImageUrl(image)) errors.image_url = "Enter a valid HTTP or HTTPS image URL without credentials.";
  return errors;
}
