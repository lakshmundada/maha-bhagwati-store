import type { Database, ProductWithVariants } from "@/types/database";

type CatalogRow = Database["public"]["Tables"]["products"]["Row"] & {
  product_variants: Database["public"]["Tables"]["product_variants"]["Row"][];
};

export function catalogProduct(row: CatalogRow): ProductWithVariants {
  return {
    ...row,
    is_active: row.is_active === true,
    is_veg: row.is_veg === true,
    created_at: row.created_at ?? "",
    product_variants: row.product_variants.flatMap((variant) =>
      variant.product_id === row.id ? [{ ...variant, product_id: row.id }] : [],
    ).sort((a, b) => a.price - b.price),
  };
}
