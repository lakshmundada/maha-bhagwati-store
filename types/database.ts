export interface Product extends Record<string, unknown> {
  id: string;
  title: string;
  slug: string;
  category: string;
  description: string | null;
  ingredients: string;
  allergens: string | null;
  shelf_life: string;
  fssai_no: string;
  is_veg: boolean;
  image_url: string | null;
  is_active: boolean;
  created_at: string;
}

export interface ProductVariant extends Record<string, unknown> {
  id: string;
  product_id: string;
  weight_label: string;
  price: number;
  mrp: number;
  stock_qty: number;
  sku: string;
}

export interface ProductWithVariants extends Product {
  product_variants: ProductVariant[];
}

type Table<
  Row extends Record<string, unknown>,
  Relationships extends unknown[] = [],
> = {
  Row: Row;
  Insert: Partial<Row>;
  Update: Partial<Row>;
  Relationships: Relationships;
};

export interface Database {
  public: {
    Tables: {
      products: Table<Product>;
      product_variants: Table<
        ProductVariant,
        [
          {
            foreignKeyName: "product_variants_product_id_fkey";
            columns: ["product_id"];
            isOneToOne: false;
            referencedRelation: "products";
            referencedColumns: ["id"];
          },
        ]
      >;
    };
    Views: Record<never, never>;
    Functions: Record<never, never>;
    Enums: Record<never, never>;
    CompositeTypes: Record<never, never>;
  };
}

export interface CartItem {
  productId: string;
  variantId: string;
  name: string;
  slug: string;
  weightLabel: string;
  price: number;
  mrp: number;
  imageUrl: string | null;
  quantity: number;
  maxStock: number;
}