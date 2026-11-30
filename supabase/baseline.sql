-- Clean Supabase projects only, before migrations 001–005. Review against hosted schema before use.
BEGIN;
CREATE TABLE public.products(
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), title text NOT NULL, slug text NOT NULL UNIQUE, category text NOT NULL,
  description text, ingredients text NOT NULL, allergens text, shelf_life text NOT NULL, fssai_no text NOT NULL,
  is_veg boolean DEFAULT true, image_url text, is_active boolean DEFAULT true, created_at timestamptz DEFAULT now());
CREATE TABLE public.product_variants(
  id uuid PRIMARY KEY, product_id uuid REFERENCES public.products ON DELETE CASCADE, weight_label text NOT NULL,
  price numeric(10,2) NOT NULL, mrp numeric(10,2) NOT NULL, stock_qty integer NOT NULL DEFAULT 0, sku text NOT NULL UNIQUE);
CREATE TABLE public.shipping_rules(
  id uuid PRIMARY KEY, zone_name text NOT NULL, flat_rate numeric(10,2) NOT NULL, free_shipping_above numeric(10,2) NOT NULL, cod_enabled boolean DEFAULT true);
CREATE TABLE public.orders(
  id uuid PRIMARY KEY, order_number text NOT NULL UNIQUE, customer_name text NOT NULL, customer_phone text NOT NULL,
  shipping_address jsonb NOT NULL, subtotal numeric(10,2) NOT NULL, shipping_fee numeric(10,2) NOT NULL, total_amount numeric(10,2) NOT NULL,
  payment_method text NOT NULL, payment_status text DEFAULT 'PENDING', razorpay_order_id text,
  order_status text DEFAULT 'PLACED', courier_name text, tracking_id text, created_at timestamptz DEFAULT now());
CREATE TABLE public.order_items(
  id uuid PRIMARY KEY, order_id uuid REFERENCES public.orders ON DELETE CASCADE, product_id uuid, variant_id uuid,
  product_title text NOT NULL, weight_label text NOT NULL, unit_price numeric(10,2) NOT NULL, quantity integer NOT NULL);
REVOKE ALL ON public.products, public.product_variants, public.shipping_rules, public.orders, public.order_items FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.products, public.product_variants, public.shipping_rules, public.orders, public.order_items TO service_role;
COMMIT;
