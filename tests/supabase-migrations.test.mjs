import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { test } from "node:test";

const modulePath = process.env.MB_PGLITE_MODULE;
const migrationNames = [
  "20261128000100_catalog_visibility",
  "20261128000200_admin_and_storage",
  "20261128000300_checkout_and_tracking",
  "20261128000400_payment_event_ledger",
];
const migration = (index) => readFileSync(new URL(`../supabase/migrations/${migrationNames[index]}.sql`, import.meta.url), "utf8");
const active = "10000000-0000-4000-8000-000000000001";
const hidden = "10000000-0000-4000-8000-000000000002";
const variant = "20000000-0000-4000-8000-000000000001";
const hiddenVariant = "20000000-0000-4000-8000-000000000002";
const rule = "30000000-0000-4000-8000-000000000001";
const admin = "40000000-0000-4000-8000-000000000001";
const member = "40000000-0000-4000-8000-000000000002";
const checkoutKey = "50000000-0000-4000-8000-000000000001";
const digest = "a".repeat(64);
const orderArgs = [
  checkoutKey, JSON.stringify([{ variant_id: variant, quantity: 1, expected_price: 120 }]),
  JSON.stringify({ name: "Fixture", email: "fixture@example.test", phone: "9999999999" }),
  JSON.stringify({ line1: "Fixture address", city: "Fixture City", state: "Fixture State", pincode: "110001" }),
  digest, 170,
];

async function fixture(t) {
  const { PGlite } = await import(pathToFileURL(modulePath).href);
  const db = new PGlite();
  t.after(() => db.close());
  await db.exec(`
    CREATE ROLE anon;
    CREATE ROLE authenticated;
    CREATE ROLE service_role BYPASSRLS;
    CREATE SCHEMA auth;
    CREATE SCHEMA storage;
    GRANT USAGE ON SCHEMA public, auth, storage TO anon, authenticated, service_role;
    CREATE TABLE auth.users(id uuid PRIMARY KEY);
    CREATE FUNCTION auth.jwt() RETURNS jsonb LANGUAGE sql STABLE
      AS $$ SELECT nullif(current_setting('request.jwt.claims', true), '')::jsonb $$;
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE
      AS $$ SELECT (auth.jwt()->>'sub')::uuid $$;
    CREATE TABLE storage.buckets(id text PRIMARY KEY, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
    CREATE TABLE storage.objects(id uuid PRIMARY KEY DEFAULT gen_random_uuid(), bucket_id text);
    ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;
    GRANT SELECT, INSERT, UPDATE, DELETE ON storage.objects TO authenticated;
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
    GRANT ALL ON ALL TABLES IN SCHEMA public TO anon, authenticated, service_role;
    INSERT INTO auth.users VALUES ('${admin}'), ('${member}');
    INSERT INTO public.products (id,title,slug,category,ingredients,shelf_life,fssai_no,is_active) VALUES
      ('${active}','Fixture Active','fixture-active','Dry Masalas','x','y','z',true),
      ('${hidden}','Fixture Hidden','fixture-hidden','Dry Masalas','x','y','z',false);
    INSERT INTO public.product_variants VALUES
      ('${variant}','${active}','100 g',120,150,1,'FIX-A'),
      ('${hiddenVariant}','${hidden}','100 g',120,150,10,'FIX-H');
    INSERT INTO public.shipping_rules VALUES ('${rule}','Fixture India',50,999,true);
  `);
  return db;
}

test("migration 001 keeps the existing matching policy, adds missing policy, and rejects security drift", { skip: !modulePath }, async (t) => {
  const db = await fixture(t);
  await db.exec("CREATE POLICY storefront_active_products ON public.products FOR SELECT TO authenticated, anon USING (is_active IS TRUE)");
  const policyId = async () => (await db.query("SELECT oid FROM pg_policy WHERE polname = 'storefront_active_products'")).rows[0].oid;
  const before = await policyId();
  await db.exec(migration(0));
  await db.exec(migration(0));
  assert.equal(await policyId(), before);
  await db.exec("SET ROLE anon");
  assert.deepEqual((await db.query("SELECT id FROM public.products")).rows, [{ id: active }]);
  assert.deepEqual((await db.query("SELECT id FROM public.product_variants")).rows, [{ id: variant }]);
  await assert.rejects(db.exec("TRUNCATE public.products CASCADE"), { code: "42501" });
  await db.exec("RESET ROLE; ALTER POLICY storefront_active_products ON public.products USING (true)");
  await assert.rejects(db.exec(migration(0)), /Existing policy differs/);
  await db.exec("ROLLBACK");
  assert.equal(await policyId(), before);
  assert.equal((await db.query("SELECT count(*)::integer AS count FROM pg_policy WHERE polname LIKE 'mb_001_expected_%'")).rows[0].count, 0);
  const preflight = readFileSync(new URL("../supabase/activation-preflight.sql", import.meta.url), "utf8");
  const report = (await db.query(preflight)).rows[0].activation_preflight;
  assert.equal(report.record_counts.products, 2);
  assert.equal(report.markers.administrators, false);
});

test("isolated migrations enforce admin, Storage, checkout replay, tracking, fulfillment, and ledger boundaries", { skip: !modulePath }, async (t) => {
  const db = await fixture(t);
  for (let i = 0; i < migrationNames.length; i++) await db.exec(migration(i));
  await assert.rejects(db.exec(migration(0)), /Later backend objects exist/);
  await db.exec("ROLLBACK");
  await db.query("INSERT INTO mb_private.administrators VALUES ($1)", [admin]);
  await db.query("INSERT INTO mb_private.delivery_pincodes VALUES ('110001', $1)", [rule]);

  async function identity(role, sub = null, isAnonymous = false) {
    await db.exec(`RESET ROLE; SET ROLE ${role}`);
    await db.query("SELECT set_config('request.jwt.claims', $1, false)", [JSON.stringify({ sub, is_anonymous: isAnonymous })]);
  }

  await identity("anon");
  await assert.rejects(db.query("SELECT id FROM public.orders"), { code: "42501" });
  await assert.rejects(db.query("SELECT * FROM public.mb_place_cod_order($1,$2,$3,$4,$5,$6)", orderArgs), { code: "42501" });
  await identity("authenticated", member);
  assert.equal((await db.query("SELECT public.mb_is_admin() AS admin")).rows[0].admin, false);
  await assert.rejects(db.query("INSERT INTO storage.objects(bucket_id) VALUES ('product-images')"), { code: "42501" });
  assert.equal((await db.query("UPDATE public.products SET title='denied' RETURNING id")).rows.length, 0);
  await identity("authenticated", admin, true);
  assert.equal((await db.query("SELECT public.mb_is_admin() AS admin")).rows[0].admin, false);
  await identity("authenticated", admin);
  assert.equal((await db.query("SELECT public.mb_is_admin() AS admin")).rows[0].admin, true);
  await db.query("INSERT INTO storage.objects(bucket_id) VALUES ('product-images')");
  await assert.rejects(db.query("UPDATE public.product_variants SET stock_qty=9"), { code: "42501" });
  assert.equal((await db.query("SELECT public.mb_update_variant($1,$2,0,9,'100 g','FIX-A',120,150) AS saved", [variant, active])).rows[0].saved, false);

  await identity("service_role");
  assert.deepEqual((await db.query("SELECT subtotal::int, shipping_fee::int, total_amount::int FROM public.mb_quote_cod($1,'110001')", [orderArgs[1]])).rows[0], { subtotal: 120, shipping_fee: 50, total_amount: 170 });
  assert.equal((await db.query("SELECT * FROM public.mb_quote_cod($1,'110002')", [orderArgs[1]])).rows.length, 0);
  await assert.rejects(db.query("SELECT * FROM public.mb_place_cod_order($1,$2,$3,$4,$5,169)", orderArgs.slice(0, 5)), /total changed/);
  const order = (await db.query("SELECT * FROM public.mb_place_cod_order($1,$2,$3,$4,$5,$6)", orderArgs)).rows[0];
  assert.deepEqual((await db.query("SELECT * FROM public.mb_place_cod_order($1,$2,$3,$4,$5,$6)", orderArgs)).rows[0], order);
  await assert.rejects(db.query("SELECT * FROM public.mb_place_cod_order($1,$2,$3,$4,$5,171)", orderArgs.slice(0, 5)), /checkout key already used/);
  await assert.rejects(db.query("SELECT * FROM public.mb_place_cod_order($1,$2,$3,$4,$5,$6)", ["50000000-0000-4000-8000-000000000002", ...orderArgs.slice(1)]), /item unavailable/);
  const bucket = "b".repeat(64);
  assert.equal((await db.query("SELECT * FROM public.mb_track_order($1,$2,$3)", [order.order_number, "c".repeat(64), bucket])).rows.length, 0);
  const tracking = (await db.query("SELECT * FROM public.mb_track_order($1,$2,$3)", [order.order_number, digest, bucket])).rows[0];
  assert.deepEqual(Object.keys(tracking), ["order_number", "order_status", "courier_name", "tracking_id"]);
  for (let i = 0; i < 8; i++) await db.query("SELECT * FROM public.mb_track_order($1,$2,$3)", [order.order_number, digest, bucket]);
  assert.equal((await db.query("SELECT * FROM public.mb_track_order($1,$2,$3)", [order.order_number, digest, bucket])).rows.length, 0);

  await identity("authenticated", admin);
  const { id } = (await db.query("SELECT id FROM public.orders")).rows[0];
  assert.equal((await db.query("SELECT payment_method FROM public.orders WHERE id = $1", [id])).rows[0].payment_method, "COD");
  assert.deepEqual((await db.query("SELECT product_title, quantity FROM public.order_items")).rows, [{ product_title: "Fixture Active", quantity: 1 }]);
  await assert.rejects(db.query("SELECT tracking_code_digest FROM public.orders"), { code: "42501" });
  await assert.rejects(db.query("SELECT public.mb_advance_order($1,'PLACED','SHIPPED','Fixture','T1')", [id]), /invalid transition/);
  assert.equal((await db.query("SELECT public.mb_advance_order($1,'PLACED','PACKED',null,null) AS advanced", [id])).rows[0].advanced, true);
  await assert.rejects(db.query("SELECT public.mb_advance_order($1,'PACKED','SHIPPED',null,null)", [id]), /courier and tracking required/);
  assert.equal((await db.query("SELECT public.mb_advance_order($1,'PACKED','SHIPPED','Fixture','T1') AS advanced", [id])).rows[0].advanced, true);
  assert.equal((await db.query("SELECT payment_status FROM public.orders")).rows[0].payment_status, "PENDING");

  await db.exec("RESET ROLE");
  await db.exec(`
    INSERT INTO public.orders (id, order_number, customer_name, customer_phone, shipping_address,
      subtotal, shipping_fee, total_amount, payment_method, razorpay_order_id)
    VALUES (gen_random_uuid(), 'FIXTURE-ONLINE', 'Fixture', '9999999999', '{}', 120, 50, 170, 'RAZORPAY', 'order_fixture')
  `);
  await identity("authenticated", admin);
  await assert.rejects(db.query("SELECT public.mb_record_payment_capture('evt1','pay_fixture','order_fixture',17000)"), { code: "42501" });
  await identity("service_role");
  const capture = async (event, payment, amount) =>
    (await db.query("SELECT public.mb_record_payment_capture($1,$2,'order_fixture',$3) AS recorded", [event, payment, amount])).rows[0].recorded;
  assert.equal(await capture("evt1", "pay_fixture", 16900), false);
  assert.equal(await capture("evt1", "pay_fixture", 17000), true);
  assert.equal(await capture("evt1", "pay_fixture", 17000), true);
  assert.equal(await capture("evt2", "pay_other", 17000), false);
  await db.exec("RESET ROLE");
  assert.equal((await db.query("SELECT count(*)::int AS count FROM mb_private.payment_captures")).rows[0].count, 1);
  assert.equal((await db.query("SELECT payment_status FROM public.orders WHERE order_number='FIXTURE-ONLINE'")).rows[0].payment_status, "PENDING");
});
