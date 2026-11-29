BEGIN;

CREATE SCHEMA IF NOT EXISTS mb_private;
REVOKE ALL ON SCHEMA mb_private FROM PUBLIC, anon, authenticated;

CREATE TABLE mb_private.administrators (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE
);
ALTER TABLE mb_private.administrators ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON mb_private.administrators FROM PUBLIC, anon, authenticated;

CREATE FUNCTION public.mb_is_admin() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (
    SELECT 1 FROM mb_private.administrators a WHERE a.user_id = (SELECT auth.uid())
  ) AND ((SELECT auth.jwt()) ->> 'is_anonymous') IS DISTINCT FROM 'true';
$$;
REVOKE ALL ON FUNCTION public.mb_is_admin() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.mb_is_admin() TO authenticated;

GRANT INSERT ON public.products, public.product_variants, public.shipping_rules TO authenticated;
GRANT UPDATE (title, slug, category, description, ingredients, allergens, shelf_life,
  fssai_no, is_veg, image_url, is_active) ON public.products TO authenticated;
GRANT UPDATE (zone_name, flat_rate, free_shipping_above, cod_enabled) ON public.shipping_rules TO authenticated;
GRANT SELECT ON public.shipping_rules, public.order_items TO authenticated;
GRANT SELECT (id, order_number, customer_name, customer_phone, shipping_address, subtotal,
  shipping_fee, total_amount, payment_method, payment_status, razorpay_order_id, order_status,
  courier_name, tracking_id, created_at) ON public.orders TO authenticated;

CREATE POLICY mb_admin_read_products ON public.products FOR SELECT TO authenticated USING ((SELECT public.mb_is_admin()));
CREATE POLICY mb_admin_insert_products ON public.products FOR INSERT TO authenticated WITH CHECK ((SELECT public.mb_is_admin()));
CREATE POLICY mb_admin_update_products ON public.products FOR UPDATE TO authenticated USING ((SELECT public.mb_is_admin())) WITH CHECK ((SELECT public.mb_is_admin()));
CREATE POLICY mb_admin_read_variants ON public.product_variants FOR SELECT TO authenticated USING ((SELECT public.mb_is_admin()));
CREATE POLICY mb_admin_insert_variants ON public.product_variants FOR INSERT TO authenticated WITH CHECK ((SELECT public.mb_is_admin()));
CREATE POLICY mb_admin_update_variants ON public.product_variants FOR UPDATE TO authenticated USING ((SELECT public.mb_is_admin())) WITH CHECK ((SELECT public.mb_is_admin()));
CREATE POLICY mb_admin_read_shipping ON public.shipping_rules FOR SELECT TO authenticated USING ((SELECT public.mb_is_admin()));
CREATE POLICY mb_admin_insert_shipping ON public.shipping_rules FOR INSERT TO authenticated WITH CHECK ((SELECT public.mb_is_admin()));
CREATE POLICY mb_admin_update_shipping ON public.shipping_rules FOR UPDATE TO authenticated USING ((SELECT public.mb_is_admin())) WITH CHECK ((SELECT public.mb_is_admin()));
CREATE POLICY mb_admin_read_orders ON public.orders FOR SELECT TO authenticated USING ((SELECT public.mb_is_admin()));
CREATE POLICY mb_admin_read_order_items ON public.order_items FOR SELECT TO authenticated USING ((SELECT public.mb_is_admin()));

CREATE FUNCTION public.mb_update_variant(p_variant uuid, p_product uuid, p_expected integer, p_stock integer,
  p_weight text, p_sku text, p_price numeric, p_mrp numeric)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF NOT public.mb_is_admin() THEN RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501'; END IF;
  IF p_expected IS NULL OR p_stock IS NULL OR p_expected < 0 OR p_stock < 0
    OR length(btrim(coalesce(p_weight, ''))) NOT BETWEEN 1 AND 40
    OR length(btrim(coalesce(p_sku, ''))) NOT BETWEEN 1 AND 64
    OR p_price IS NULL OR p_mrp IS NULL OR p_price < 0 OR p_mrp < p_price
    OR p_mrp > 99999999.99 OR round(p_price, 2) <> p_price OR round(p_mrp, 2) <> p_mrp THEN
    RAISE EXCEPTION 'invalid quantity' USING ERRCODE = '22023';
  END IF;
  UPDATE public.product_variants SET stock_qty = p_stock, weight_label = btrim(p_weight),
    sku = btrim(p_sku), price = p_price, mrp = p_mrp
    WHERE id = p_variant AND product_id = p_product AND stock_qty = p_expected;
  RETURN FOUND;
END;
$$;
REVOKE ALL ON FUNCTION public.mb_update_variant(uuid, uuid, integer, integer, text, text, numeric, numeric) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.mb_update_variant(uuid, uuid, integer, integer, text, text, numeric, numeric) TO authenticated;

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('product-images', 'product-images', true, 5242880, ARRAY['image/jpeg', 'image/png', 'image/webp']);

CREATE POLICY mb_admin_image_select ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'product-images' AND (SELECT public.mb_is_admin()));
CREATE POLICY mb_admin_image_insert ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'product-images' AND (SELECT public.mb_is_admin()));
CREATE POLICY mb_admin_image_update ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id = 'product-images' AND (SELECT public.mb_is_admin()))
  WITH CHECK (bucket_id = 'product-images' AND (SELECT public.mb_is_admin()));
CREATE POLICY mb_admin_image_delete ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'product-images' AND (SELECT public.mb_is_admin()));

COMMIT;
