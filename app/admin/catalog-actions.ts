"use server";

import { revalidatePath } from "next/cache";
import { requireAdministrator } from "@/lib/supabase/admin";
import { productCategories, validateProduct, type ProductFormValues } from "@/components/admin/products/product-model";
import { parseStock, validateVariant, type VariantDraft } from "@/components/admin/inventory/inventory-model";

const uuid = /^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i;

export async function saveProduct(id: string | null, values: ProductFormValues): Promise<string | null> {
  const { client } = await requireAdministrator();
  if ((id !== null && !uuid.test(id)) || !values || typeof values !== "object") return "Invalid product.";
  const { title, slug, category, ingredients, shelf_life, fssai_no, image_url, description, allergens, is_veg, is_active } = values;
  if ([title, slug, category, ingredients, shelf_life, fssai_no].some((value) => typeof value !== "string") ||
    [image_url, description, allergens].some((value) => value !== null && typeof value !== "string") ||
    typeof is_veg !== "boolean" || typeof is_active !== "boolean") return "Invalid product fields.";
  const draft = {
    title: title.trim(), slug: slug.trim(), category: category.trim(), ingredients: ingredients.trim(),
    shelf_life: shelf_life.trim(), fssai_no: fssai_no.trim(), image_url: image_url?.trim() || null,
    description: description?.trim() || null, allergens: allergens?.trim() || null, is_veg, is_active,
  };
  const previous = id ? await client.from("products").select("category").eq("id", id).maybeSingle() : null;
  if (id && (previous?.error || !previous?.data)) return "Product is unavailable.";
  const categories = previous?.data ? [...productCategories, previous.data.category] : productCategories;
  if (Object.keys(validateProduct(draft, categories)).length) return "Check the product fields and try again.";
  const mutation = id ? client.from("products").update(draft).eq("id", id) : client.from("products").insert(draft);
  const { data, error } = await mutation.select("id").single();
  if (error?.code === "23505") return "This product slug is already in use.";
  if (error || !data) return "Product could not be saved.";
  revalidatePath("/");
  revalidatePath("/products/[slug]", "page");
  revalidatePath("/admin/products");
  return null;
}

export async function saveVariant(id: string | null, expectedStock: number | null, draft: VariantDraft): Promise<string | null> {
  const { client } = await requireAdministrator();
  if (process.env.MB_INR_UNITS_CONFIRMED !== "true") return "Confirm catalog currency units before saving variant changes.";
  if ((id !== null && !uuid.test(id)) || !draft ||
    [draft.product_id, draft.weight_label, draft.sku, draft.price, draft.mrp, draft.stock_qty].some((v) => typeof v !== "string") ||
    !uuid.test(draft.product_id)) return "Invalid variant.";
  const { data: product, error: productError } = await client.from("products").select("id,title,category,is_active").eq("id", draft.product_id).maybeSingle();
  if (productError || !product || Object.keys(validateVariant(draft, [{ ...product, is_active: product.is_active === true }])).length) return "Check the variant fields and try again.";
  const price = Number(draft.price);
  const mrp = Number(draft.mrp);
  const stock = parseStock(draft.stock_qty);
  if (stock === null || stock > 2147483647 || mrp > 99999999.99) return "Price or stock exceeds the supported range.";
  const weight_label = draft.weight_label.trim();
  const sku = draft.sku.trim();
  const result = id && expectedStock !== null
    ? await client.rpc("mb_update_variant", { p_variant: id, p_product: draft.product_id, p_expected: expectedStock, p_stock: stock, p_weight: weight_label, p_sku: sku, p_price: price, p_mrp: mrp })
    : id ? null : await client.from("product_variants").insert({ id: crypto.randomUUID(), product_id: draft.product_id, weight_label, sku, price, mrp, stock_qty: stock }).select("id").single();
  if (result?.error?.code === "23505") return "This SKU is already in use.";
  if (!result || result.error) return "Variant could not be saved.";
  if (!result.data) return "Stock changed since you opened the editor. Reload and review the current stock.";
  revalidatePath("/");
  revalidatePath("/products/[slug]", "page");
  revalidatePath("/admin/inventory", "page");
  revalidatePath("/admin/products");
  revalidatePath("/admin");
  return null;
}
