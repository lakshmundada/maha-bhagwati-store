export type Product = {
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
};

export type ProductVariant = {
  id: string;
  product_id: string;
  weight_label: string;
  price: number;
  mrp: number;
  stock_qty: number;
  sku: string;
};

export type ProductWithVariants = Product & {
  product_variants: ProductVariant[];
};

type Table<
  Row extends Record<string, unknown>,
  Relationships extends unknown[] = [],
> = {
  Row: Row;
  Insert: Partial<Row>;
  Update: Partial<Row>;
  Relationships: Relationships;
};

type ProductRow = Omit<Product, "is_veg" | "is_active" | "created_at"> & {
  is_veg: boolean | null;
  is_active: boolean | null;
  created_at: string | null;
};

type VariantRow = Omit<ProductVariant, "product_id"> & { product_id: string | null };

export type ShippingRuleRow = {
  id: string;
  zone_name: string;
  flat_rate: number;
  free_shipping_above: number;
  cod_enabled: boolean | null;
  enabled: boolean;
};

export type OrderRow = {
  id: string;
  order_number: string;
  customer_name: string;
  customer_email: string | null;
  customer_phone: string;
  shipping_address: Record<string, unknown>;
  subtotal: number;
  shipping_fee: number;
  total_amount: number;
  payment_method: string;
  payment_status: string | null;
  managed_cod: boolean;
  order_status: string | null;
  created_at: string | null;
};

export type OrderItemRow = {
  id: string;
  order_id: string | null;
  product_id: string | null;
  variant_id: string | null;
  product_title: string;
  weight_label: string;
  unit_price: number;
  quantity: number;
};

export interface Database {
  public: {
    Tables: {
      products: Table<ProductRow>;
      product_variants: Table<
        VariantRow,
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
      shipping_rules: Table<ShippingRuleRow>;
      orders: Table<OrderRow>;
      order_items: Table<OrderItemRow>;
    };
    Views: Record<never, never>;
    Functions: {
      mb_guest_order_status: {
        Args: { p_reference: string; p_mobile: string };
        Returns: {
          order_number: string;
          created_at: string | null;
          updated_at: string | null;
          items: { title: string; quantity: number }[];
          total_amount: number;
          order_status: import("../lib/commerce/orders").CodStatus;
          payment_status: "PAID" | "PENDING";
        }[];
      };
      mb_is_admin: { Args: Record<never, never>; Returns: boolean };
      mb_update_variant: { Args: { p_variant: string; p_product: string; p_expected: number; p_stock: number; p_weight: string; p_sku: string; p_price: number; p_mrp: number }; Returns: boolean };
      mb_manage_cod_order: { Args: { p_order: string; p_operation: string; p_reason: string; p_attested: boolean }; Returns: string | null };
      mb_submit_pending_cod: { Args: { p_key: string; p_lines: { variant_id: string; quantity: number; expected_price: number }[]; p_contact: { name: string; phone: string }; p_address: Record<string, string>; p_expires: string; p_expected_total: number; p_local_delivery: boolean }; Returns: { order_number: string; total_amount: number }[] };
      mb_quote_local_cod: Database["public"]["Functions"]["mb_quote_cod"];
      mb_quote_cod: { Args: { p_lines: { variant_id: string; quantity: number; expected_price: number }[]; p_pincode: string }; Returns: { subtotal: number; shipping_fee: number; total_amount: number }[] };
      mb_consume_commerce_budget: { Args: { p_bucket: string }; Returns: boolean };
      mb_recover_cod_receipt: { Args: { p_key: string; p_expires: string }; Returns: { status: "placed" | "missing" | "expired"; reference: string | null; cart: [string, number, number][] | null }[] };
    };
    Enums: Record<never, never>;
    CompositeTypes: Record<never, never>;
  };
}

export interface CartItem {
  variantId: string;
  productId: string;
  name: string;
  slug: string;
  weightLabel: string;
  price: number;
  mrp: number;
  quantity: number;
  imageUrl: string | null;
  maxStock: number;
}
