BEGIN;

ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_variants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shipping_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.products, public.product_variants, public.shipping_rules,
  public.orders, public.order_items FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.products, public.product_variants TO anon, authenticated;

CREATE POLICY storefront_active_products ON public.products FOR SELECT
  TO anon, authenticated USING (is_active IS TRUE);

CREATE POLICY storefront_active_variants ON public.product_variants FOR SELECT
  TO anon, authenticated USING (EXISTS (
    SELECT 1 FROM public.products p WHERE p.id = product_id AND p.is_active IS TRUE
  ));

CREATE INDEX IF NOT EXISTS product_variants_product_id_idx ON public.product_variants (product_id);
CREATE INDEX IF NOT EXISTS order_items_order_id_idx ON public.order_items (order_id);

-- Supabase-managed rls_auto_enable() is outside this migration.
COMMIT;
