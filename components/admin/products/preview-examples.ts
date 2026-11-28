import { emptyProduct, type ProductListRow } from "./product-model";
import type { ProductVariant } from "@/types/database";

// Explicitly synthetic examples for the development-only listing and editor.
export const exampleProducts = [
  {
    product: {
      ...emptyProduct,
      id: "sample-spice",
      title: "Example Spice Blend",
      slug: "example-spice-blend",
      category: "Dry Masalas",
      description: "Synthetic description for the editing preview.",
      ingredients: "Example spices",
      allergens: "Example allergen disclosure",
      shelf_life: "Example shelf life",
      fssai_no: "EXAMPLE",
      is_veg: true,
      is_active: true,
    },
    variants: [
      { id: "sample-spice-100", product_id: "sample-spice", weight_label: "100 g", sku: "EX-SPICE-100", price: 120, mrp: 150, stock_qty: 24 },
      { id: "sample-spice-250", product_id: "sample-spice", weight_label: "250 g", sku: "EX-SPICE-250", price: 210, mrp: 250, stock_qty: 5 },
    ],
  },
  {
    product: {
      ...emptyProduct,
      id: "sample-pickle",
      title: "Example Lemon Pickle",
      slug: "example-lemon-pickle",
      category: "Pickles",
      is_active: false,
    },
    variants: [{ id: "sample-pickle-500", product_id: "sample-pickle", weight_label: "500 g", sku: "EX-PICKLE-500", price: 150, mrp: 180, stock_qty: 0 }],
  },
  {
    product: {
      ...emptyProduct,
      id: "sample-combo",
      title: "Example Tasting Combo",
      slug: "example-tasting-combo",
      category: "Combo Packs",
      is_active: true,
    },
    variants: [],
  },
] satisfies readonly (Omit<ProductListRow, "variants"> & { variants: ProductVariant[] })[];
