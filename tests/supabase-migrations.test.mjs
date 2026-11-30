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
  `);
  await db.exec(readFileSync(new URL("../supabase/baseline.sql", import.meta.url), "utf8"));
  await db.exec(`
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

test("COD approval migration preserves legacy stock and enforces the managed lifecycle", { skip: !modulePath }, async (t) => {
  const db = await fixture(t);
  for (let i = 0; i < migrationNames.length; i++) await db.exec(migration(i));
  await db.query("INSERT INTO mb_private.administrators VALUES ($1)", [admin]);
  await db.query("INSERT INTO mb_private.delivery_pincodes VALUES ('110001', $1)", [rule]);
  const legacy = (await db.query("SELECT * FROM public.mb_place_cod_order($1,$2,$3,$4,$5,$6)", orderArgs)).rows[0];
  await db.query("UPDATE public.product_variants SET stock_qty=1 WHERE id=$1", [variant]);
  await db.exec(readFileSync(new URL("../supabase/migrations/20261128000500_cod_approval.sql", import.meta.url), "utf8"));
  await db.exec(readFileSync(new URL("../supabase/migrations/20261128000600_hosted_cod_shipping.sql", import.meta.url), "utf8"));
  await db.exec(readFileSync(new URL("../supabase/migrations/20261128000700_guest_order_status.sql", import.meta.url), "utf8"));

  const setRole = async (role, sub = null) => {
    await db.exec(`RESET ROLE; SET ROLE ${role}`);
    await db.query("SELECT set_config('request.jwt.claims', $1, false)", [JSON.stringify({ sub })]);
  };
  const future = "2099-01-01T00:00:00Z";
  const expired = "2000-01-01T00:00:00Z";
  const key = (index) => `60000000-0000-4000-8000-${String(index).padStart(12, "0")}`;
  const line = (id, quantity = 1, price = 120) => ({ variant_id: id, quantity, expected_price: price });
  const submit = (index, lines = [line(variant)], total = 170, expires = future, pincode = "411009", local = true) =>
    db.query("SELECT * FROM public.mb_submit_pending_cod($1,$2,$3,$4,$5,$6,$7)", [
      key(index), JSON.stringify(lines), JSON.stringify({ name: "Fixture", phone: index === 2 ? "+919999999999" : "9999999999" }), JSON.stringify({ ...JSON.parse(orderArgs[3]), pincode }), expires, total, local,
    ]);
  const receipt = (index, expires = future) => db.query("SELECT * FROM public.mb_recover_cod_receipt($1,$2)", [key(index), expires]);
  const action = async (id, op, reason = "", attested = false) =>
    (await db.query("SELECT public.mb_manage_cod_order($1,$2,$3,$4) AS result", [id, op, reason, attested])).rows[0].result;
  const inventory = async (id = variant) =>
    (await db.query("SELECT stock_qty FROM public.product_variants WHERE id=$1", [id])).rows[0].stock_qty;
  const order = async (reference) =>
    (await db.query("SELECT id,order_status,payment_status,managed_cod FROM public.orders WHERE order_number=$1", [reference])).rows[0];
  const lookup = (reference, mobile = "9999999999") =>
    db.query("SELECT * FROM public.mb_guest_order_status($1,$2)", [reference, mobile]);
  const verifyStatus = async (reference, status, payment = "PENDING") => {
    await setRole("service_role");
    const { rows: [result] } = await lookup(reference);
    assert.equal(result.order_status, status);
    assert.equal(result.payment_status, payment);
    assert.ok(result.updated_at >= result.created_at);
    await setRole("authenticated", admin);
  };

  await setRole("service_role");
  await assert.rejects(db.query("SELECT * FROM public.mb_place_cod_order($1,$2,$3,$4,$5,$6)", orderArgs), { code: "42501" });
  await assert.rejects(db.query("SELECT * FROM public.mb_track_order($1,$2,$3)", [legacy.order_number, digest, digest]), { code: "42501" });
  await assert.rejects(db.query("SELECT public.mb_record_payment_capture('evt','pay','provider',17000)"), { code: "42501" });
  for (const quantity of [0, -1, 1.5]) await assert.rejects(submit(1, [line(variant, quantity)]), /invalid cart/);
  await assert.rejects(submit(1, [line(variant, 2)], 290), /item unavailable/);
  await assert.rejects(submit(1, [line(variant, 1, 119)], 169), /price changed/);
  await assert.rejects(submit(1, [line(variant)], 169), /total changed/);
  await assert.rejects(submit(9, [line(variant)], 170, expired), /checkout expired/);
  assert.deepEqual((await receipt(9, expired)).rows[0], { status: "expired", reference: null, cart: null });
  await assert.rejects(submit(9, [line(variant)], 170, future, "011001"), /invalid checkout/);
  await assert.rejects(submit(9, [line(variant)], 170, future, "411009", false), /delivery not available/);
  const first = (await submit(1)).rows[0];
  const second = (await submit(2)).rows[0];
  const rejectable = (await submit(3)).rows[0];
  assert.match(first.order_number, /^MB-[A-F0-9]{32}$/);
  for (const [reference, mobile] of [
    [first.order_number, "9999999998"], ["MB-" + "F".repeat(32), "9999999999"],
    ["", ""], [first.order_number, "invalid"], [legacy.order_number, "9999999999"],
  ]) assert.deepEqual((await lookup(reference, mobile)).rows, []);
  const { rows: [guest] } = await lookup(first.order_number);
  assert.deepEqual(Object.keys(guest).sort(), [
    "created_at", "items", "order_number", "order_status", "payment_status", "total_amount", "updated_at",
  ]);
  assert.equal(guest.order_status, "PENDING_APPROVAL");
  assert.deepEqual(guest.items, [{ title: "Fixture Active", quantity: 1 }]);
  assert.equal(Number(guest.total_amount), 170);
  const lookupBucket = "b".repeat(64);
  for (let attempt = 1; attempt <= 11; attempt++) {
    const { rows: [{ allowed }] } = await db.query(
      "SELECT public.mb_consume_commerce_budget($1) AS allowed", [lookupBucket],
    );
    assert.equal(allowed, attempt <= 10);
  }
  assert.deepEqual((await submit(1)).rows[0], first);
  assert.deepEqual((await receipt(1, expired)).rows[0], { status: "placed", reference: first.order_number, cart: [[variant, 1, 120]] });
  assert.deepEqual((await receipt(5)).rows[0], { status: "missing", reference: null, cart: null });
  assert.equal(await inventory(), 1);
  const firstOrder = await order(first.order_number);
  const secondOrder = await order(second.order_number);
  const rejectableOrder = await order(rejectable.order_number);
  assert.equal(firstOrder.order_status, "PENDING_APPROVAL");
  const legacyOrder = await order(legacy.order_number);
  assert.equal(legacyOrder.managed_cod, false);
  assert.equal(legacyOrder.order_status, "PLACED");

  await setRole("authenticated", member);
  await assert.rejects(lookup(first.order_number), { code: "42501" });
  await assert.rejects(action(firstOrder.id, "accept"), { code: "42501" });
  await assert.rejects(db.query("UPDATE public.product_variants SET stock_qty=42"), { code: "42501" });
  await setRole("anon");
  await assert.rejects(lookup(first.order_number), { code: "42501" });
  await assert.rejects(db.query("SELECT customer_phone FROM public.orders"), { code: "42501" });
  await assert.rejects(receipt(1), { code: "42501" });
  await assert.rejects(action(firstOrder.id, "accept"), { code: "42501" });
  await setRole("authenticated", admin);
  assert.match(await action(legacyOrder.id, "cancel", "Legacy", true), /unavailable/);
  assert.equal(await action(firstOrder.id, "accept"), null);
  await verifyStatus(first.order_number, "CONFIRMED");
  assert.equal(await inventory(), 0);
  assert.equal((await order(first.order_number)).payment_status, "PENDING");
  assert.match(await action(firstOrder.id, "accept"), /status changed/);
  assert.match(await action(secondOrder.id, "accept"), /Insufficient inventory for Fixture Active/);
  assert.equal((await order(second.order_number)).order_status, "PENDING_APPROVAL");
  assert.equal((await db.query("SELECT public.mb_update_variant($1,$2,1,9,'100 g','FIX-A',120,150) AS saved", [variant, active])).rows[0].saved, false);
  assert.equal(await action(rejectableOrder.id, "reject", "Customer declined"), null);
  await verifyStatus(rejectable.order_number, "REJECTED");
  assert.equal(await inventory(), 0);
  assert.match(await action(firstOrder.id, "cancel", "Cancelled"), /Invalid/);
  assert.equal(await action(firstOrder.id, "cancel", "Cancelled", true), null);
  await verifyStatus(first.order_number, "CANCELLED");
  assert.match(await action(firstOrder.id, "cancel", "Duplicate", true), /status changed/);
  assert.equal(await inventory(), 1);
  assert.equal(await action(secondOrder.id, "accept"), null);
  assert.match(await action(secondOrder.id, "complete"), /Invalid/);
  assert.equal(await action(secondOrder.id, "complete", "", true), null);
  await verifyStatus(second.order_number, "COMPLETED", "PAID");
  assert.equal((await order(second.order_number)).payment_status, "PAID");
  assert.equal(await inventory(), 0);
  assert.match(await action(secondOrder.id, "cancel", "Dispatched", true), /status changed/);

  await db.exec("RESET ROLE");
  assert.equal((await db.query("SELECT count(*)::int AS count FROM mb_private.cod_order_events WHERE actor_id=$1", [admin])).rows[0].count, 5);
  await db.query("UPDATE public.product_variants SET stock_qty=1, price=999, mrp=999 WHERE id=$1", [variant]);
  await db.query("UPDATE public.products SET is_active=true WHERE id=$1", [hidden]);
  await setRole("service_role");
  assert.equal((await db.query("SELECT shipping_fee FROM public.mb_quote_local_cod($1,'411009')", [JSON.stringify([line(variant, 1, 999)])])).rows[0].shipping_fee, "0");
  const mixed = (await submit(4, [line(variant, 1, 999), line(hiddenVariant)], 1119)).rows[0];
  const mixedOrder = await order(mixed.order_number);
  await db.exec("RESET ROLE");
  await db.query("UPDATE public.product_variants SET stock_qty=0 WHERE id=$1", [hiddenVariant]);
  await setRole("authenticated", admin);
  assert.match(await action(mixedOrder.id, "accept"), /Insufficient inventory/);
  assert.equal(await inventory(), 1);
  assert.equal((await order(mixed.order_number)).order_status, "PENDING_APPROVAL");
});

test("hosted COD uses the approved database rule without pincode mappings", { skip: !modulePath }, async (t) => {
  const db = await fixture(t);
  for (let i = 0; i < migrationNames.length; i++) await db.exec(migration(i));
  for (const name of ["20261128000500_cod_approval", "20261128000600_hosted_cod_shipping"]) {
    await db.exec(readFileSync(new URL(`../supabase/migrations/${name}.sql`, import.meta.url), "utf8"));
  }
  const approvedRule = "85a358a3-c3bb-4961-a677-af998e996ae6";
  const setRule = async (sql, values = []) => {
    await db.exec("RESET ROLE");
    await db.query(sql, [approvedRule, ...values]);
    await db.exec("SET ROLE service_role");
  };
  const lines = (price = 120) => JSON.stringify([{ variant_id: variant, quantity: 1, expected_price: price }]);
  const quote = (pincode, price = 120) => db.query(
    "SELECT shipping_fee::int, total_amount::int FROM public.mb_quote_cod($1,$2)", [lines(price), pincode],
  );
  const submit = (key, pincode, total) => db.query(
    "SELECT * FROM public.mb_submit_pending_cod($1,$2,$3,$4,clock_timestamp()+interval '1 hour',$5,false)",
    [key, lines(), orderArgs[2], JSON.stringify({ ...JSON.parse(orderArgs[3]), pincode }), total],
  );

  await db.exec("SET ROLE anon");
  await assert.rejects(quote("411009"), { code: "42501" });
  await db.exec("RESET ROLE; SET ROLE authenticated");
  await assert.rejects(submit(checkoutKey, "411009", 170), { code: "42501" });
  await db.exec("RESET ROLE; SET ROLE service_role");
  assert.equal((await quote("411009")).rows.length, 0);
  await assert.rejects(submit(checkoutKey, "411009", 170), /delivery not available/);
  await setRule("INSERT INTO public.shipping_rules(id,zone_name,flat_rate,free_shipping_above,cod_enabled) VALUES ($1,'Standard India Shipping',50,999,true)");

  for (const pincode of ["110001", "411009", "799001"]) {
    assert.deepEqual((await quote(pincode)).rows, [{ shipping_fee: 50, total_amount: 170 }]);
  }
  assert.equal((await quote("011001")).rows.length, 0);
  await assert.rejects(submit(checkoutKey, "41109", 170), /invalid checkout/);

  await setRule("UPDATE public.shipping_rules SET flat_rate=59 WHERE id=$1");
  assert.deepEqual((await quote("411009")).rows, [{ shipping_fee: 59, total_amount: 179 }]);
  await assert.rejects(submit(checkoutKey, "411009", 170), /total changed/);
  const placed = (await submit(checkoutKey, "411009", 179)).rows[0];
  assert.deepEqual((await submit(checkoutKey, "411009", 179)).rows[0], placed);
  assert.deepEqual((await db.query("SELECT order_status, shipping_fee::int FROM public.orders")).rows, [
    { order_status: "PENDING_APPROVAL", shipping_fee: 59 },
  ]);
  assert.equal((await db.query("SELECT stock_qty FROM public.product_variants WHERE id=$1", [variant])).rows[0].stock_qty, 1);

  const anotherKey = "50000000-0000-4000-8000-000000000002";
  for (const flag of ["enabled", "cod_enabled"]) {
    await setRule(`UPDATE public.shipping_rules SET ${flag}=false WHERE id=$1`);
    assert.equal((await quote("411009")).rows.length, 0);
    await assert.rejects(submit(anotherKey, "411009", 179), /delivery not available/);
    await setRule(`UPDATE public.shipping_rules SET ${flag}=true WHERE id=$1`);
  }
  await db.exec("RESET ROLE");
  assert.equal((await db.query("SELECT count(*)::int AS count FROM mb_private.delivery_pincodes")).rows[0].count, 0);
  for (const price of [998.99, 999]) {
    await db.query("UPDATE public.product_variants SET price=$2, mrp=$2 WHERE id=$1", [variant, price]);
    assert.equal((await quote("411009", price)).rows[0].shipping_fee, price === 999 ? 0 : 59);
  }
});
