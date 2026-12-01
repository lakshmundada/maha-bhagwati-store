# Maha Bhagwati ERD verification

Verified 1 December 2026 against the linked Supabase project by read-only catalog query. No application records or credentials were retrieved. The baseline, migrations 001–007 and the application data access and TypeScript models were compared with the catalog.

## Coverage

- **Project-owned** — 10 tables, 71 columns, 10 PKs, 6 FKs and 7 unique constraints.
- **All represented** — 13 tables, 135 columns, 13 PKs, 7 FKs and 8 unique constraints.
- 12 additional unique indexes, separately marked UI. Every depicted table has RLS enabled.
- Missing project entities, columns and physical FKs — 0. The diagram has one page and contains physical edges only.

## Foreign keys

| ID | Constraint | Referencing columns | Referenced columns | Parents per child | Children per parent | ON DELETE | ON UPDATE |
|---|---|---|---|---|---|---|---|
| FK01 | administrators_user_id_fkey | mb_private.administrators(user_id) | auth.users(id) | 1 | 0..1 | CASCADE | NO ACTION |
| FK02 | cod_order_events_order_id_fkey | mb_private.cod_order_events(order_id) | public.orders(id) | 1 | 0..* | NO ACTION | NO ACTION |
| FK03 | delivery_pincodes_rule_id_fkey | mb_private.delivery_pincodes(rule_id) | public.shipping_rules(id) | 1 | 0..* | NO ACTION | NO ACTION |
| FK04 | payment_captures_order_id_fkey | mb_private.payment_captures(order_id) | public.orders(id) | 1 | 0..1 | NO ACTION | NO ACTION |
| FK05 | order_items_order_id_fkey | public.order_items(order_id) | public.orders(id) | 0..1 | 0..* | CASCADE | NO ACTION |
| FK06 | product_variants_product_id_fkey | public.product_variants(product_id) | public.products(id) | 0..1 | 0..* | CASCADE | NO ACTION |
| FK07 | objects_bucketId_fkey | storage.objects(bucket_id) | storage.buckets(id) | 0..1 | 0..* | NO ACTION | NO ACTION |

## Unique indexes and table constraints

- `CREATE UNIQUE INDEX mb_orders_razorpay_order_unique ON public.orders USING btree (razorpay_order_id) WHERE (razorpay_order_id IS NOT NULL)`
- `CREATE UNIQUE INDEX confirmation_token_idx ON auth.users USING btree (confirmation_token) WHERE ((confirmation_token)::text !~ '^[0-9 ]*$'::text)`
- `CREATE UNIQUE INDEX recovery_token_idx ON auth.users USING btree (recovery_token) WHERE ((recovery_token)::text !~ '^[0-9 ]*$'::text)`
- `CREATE UNIQUE INDEX email_change_token_current_idx ON auth.users USING btree (email_change_token_current) WHERE ((email_change_token_current)::text !~ '^[0-9 ]*$'::text)`
- `CREATE UNIQUE INDEX email_change_token_new_idx ON auth.users USING btree (email_change_token_new) WHERE ((email_change_token_new)::text !~ '^[0-9 ]*$'::text)`
- `CREATE UNIQUE INDEX reauthentication_token_idx ON auth.users USING btree (reauthentication_token) WHERE ((reauthentication_token)::text !~ '^[0-9 ]*$'::text)`
- `CREATE UNIQUE INDEX users_email_partial_key ON auth.users USING btree (email) WHERE (is_sso_user = false)`
- `CREATE UNIQUE INDEX bname ON storage.buckets USING btree (name)`
- `CREATE UNIQUE INDEX objects_bucket_id_name_version_key ON storage.objects USING btree (bucket_id, name COLLATE "C", version) NULLS NOT DISTINCT`
- `CREATE UNIQUE INDEX idx_objects_current_version ON storage.objects USING btree (bucket_id, name COLLATE "C") WHERE (archived_at IS NULL)`
- `CREATE UNIQUE INDEX idx_objects_null_version ON storage.objects USING btree (bucket_id, name COLLATE "C") WHERE (NOT is_versioned)`
- `CREATE UNIQUE INDEX objects_archived_order_uq ON storage.objects USING btree (bucket_id, name COLLATE "C", archived_at) WHERE (archived_at IS NOT NULL)`

**mb_private.administrators**

- `administrators_pkey` — `PRIMARY KEY (user_id)`

**mb_private.cod_order_events**

- `cod_order_events_order_id_status_key` — `UNIQUE (order_id, status)`
- `cod_order_events_pkey` — `PRIMARY KEY (id)`
- Defaults and identities — `changed_at = clock_timestamp()`, `id = GENERATED ALWAYS AS IDENTITY`.

**mb_private.delivery_pincodes**

- `delivery_pincodes_pincode_check` — `CHECK ((pincode ~ '^[1-9][0-9]{5}$'::text))`
- `delivery_pincodes_pkey` — `PRIMARY KEY (pincode)`

**mb_private.payment_captures**

- `payment_captures_amount_paise_check` — `CHECK ((amount_paise > 0))`
- `payment_captures_event_id_check` — `CHECK (((length(event_id) >= 1) AND (length(event_id) <= 128)))`
- `payment_captures_order_id_key` — `UNIQUE (order_id)`
- `payment_captures_pkey` — `PRIMARY KEY (event_id)`
- `payment_captures_provider_payment_id_check` — `CHECK ((provider_payment_id ~ '^pay_[A-Za-z0-9]+$'::text))`
- `payment_captures_provider_payment_id_key` — `UNIQUE (provider_payment_id)`
- Defaults and identities — `received_at = now()`.

**mb_private.tracking_budget**

- `tracking_budget_pkey` — `PRIMARY KEY (bucket)`

**public.order_items**

- `mb_order_item_quantity` — `CHECK ((quantity > 0))`
- `order_items_pkey` — `PRIMARY KEY (id)`
- Defaults and identities — `id = gen_random_uuid()`.

**public.orders**

- `mb_managed_cod_state` — `CHECK (((NOT managed_cod) OR ((NOT (payment_method IS DISTINCT FROM 'COD'::text)) AND (order_status IS NOT NULL) AND (payment_status IS NOT NULL) AND (((order_status = 'COMPLETED'::text) AND (payment_status = 'PAID'::text)) OR ((order_status = ANY (ARRAY['PENDING_APPROVAL'::text, 'CONFIRMED'::text, 'REJECTED'::text, 'CANCELLED'::text])) AND (payment_status = 'PENDING'::text))))))`
- `orders_checkout_key_key` — `UNIQUE (checkout_key)`
- `orders_order_number_key` — `UNIQUE (order_number)`
- `orders_pkey` — `PRIMARY KEY (id)`
- Defaults and identities — `id = gen_random_uuid()`, `payment_status = 'PENDING'::text`, `order_status = 'PLACED'::text`, `created_at = now()`, `managed_cod = false`.

**public.product_variants**

- `mb_variant_prices` — `CHECK ((((price >= (0)::numeric) AND (price <= 99999999.99)) AND ((mrp >= price) AND (mrp <= 99999999.99)) AND (round(price, 2) = price) AND (round(mrp, 2) = mrp)))`
- `mb_variant_stock` — `CHECK ((stock_qty >= 0))`
- `product_variants_pkey` — `PRIMARY KEY (id)`
- `product_variants_sku_key` — `UNIQUE (sku)`
- Defaults and identities — `id = gen_random_uuid()`, `stock_qty = 0`.

**public.products**

- `products_pkey` — `PRIMARY KEY (id)`
- `products_slug_key` — `UNIQUE (slug)`
- Defaults and identities — `id = gen_random_uuid()`, `is_veg = true`, `is_active = true`, `created_at = now()`.

**public.shipping_rules**

- `mb_shipping_amounts` — `CHECK ((((flat_rate >= (0)::numeric) AND (flat_rate <= 99999999.99)) AND ((free_shipping_above >= (0)::numeric) AND (free_shipping_above <= 99999999.99)) AND (round(flat_rate, 2) = flat_rate) AND (round(free_shipping_above, 2) = free_shipping_above)))`
- `shipping_rules_pkey` — `PRIMARY KEY (id)`
- Defaults and identities — `id = gen_random_uuid()`, `cod_enabled = true`, `enabled = true`.

**auth.users**

- `users_email_change_confirm_status_check` — `CHECK (((email_change_confirm_status >= 0) AND (email_change_confirm_status <= 2)))`
- `users_phone_key` — `UNIQUE (phone)`
- `users_pkey` — `PRIMARY KEY (id)`
- Stored generated column `confirmed_at` — `LEAST(email_confirmed_at, phone_confirmed_at)`.
- Defaults and identities — `phone = NULL::character varying`, `phone_change = ''::character varying`, `phone_change_token = ''::character varying`, `email_change_token_current = ''::character varying`, `email_change_confirm_status = 0`, `reauthentication_token = ''::character varying`, `is_sso_user = false`, `is_anonymous = false`.

**storage.buckets**

- `buckets_lifecycle_configuration_pair_check` — `CHECK (((lifecycle_configuration IS NULL) = (lifecycle_configuration_generation IS NULL)))`
- `buckets_lifecycle_configuration_shape_check` — `CHECK (((lifecycle_configuration IS NULL) OR ((jsonb_typeof(lifecycle_configuration) = 'object'::text) AND (lifecycle_configuration ? 'rules'::text) AND
CASE
    WHEN (jsonb_typeof((lifecycle_configuration -> 'rules'::text)) = 'array'::text) THEN ((jsonb_array_length((lifecycle_configuration -> 'rules'::text)) >= 1) AND (jsonb_array_length((lifecycle_configuration -> 'rules'::text)) <= 1000))
    ELSE false
END)))`
- `buckets_lifecycle_configuration_standard_only_check` — `CHECK (((type = 'STANDARD'::storage.buckettype) OR ((lifecycle_configuration IS NULL) AND (lifecycle_configuration_generation IS NULL))))`
- `buckets_pkey` — `PRIMARY KEY (id)`
- `buckets_versioning_standard_only_check` — `CHECK (((type = 'STANDARD'::storage.buckettype) OR (versioning_status = 'DISABLED'::text)))`
- `buckets_versioning_status_check` — `CHECK ((versioning_status = ANY (ARRAY['DISABLED'::text, 'ENABLED'::text, 'SUSPENDED'::text])))`
- Defaults and identities — `created_at = now()`, `updated_at = now()`, `public = false`, `avif_autodetection = false`, `type = 'STANDARD'::storage.buckettype`, `versioning_status = 'DISABLED'::text`.

**storage.objects**

- `objects_pkey` — `PRIMARY KEY (id)`
- Stored generated column `path_tokens` — `string_to_array(name, '/'::text)`.
- Defaults and identities — `id = gen_random_uuid()`, `created_at = now()`, `updated_at = now()`, `last_accessed_at = now()`, `is_delete_marker = false`, `is_versioned = false`.

## Reconciliation and implementation

- 001 establishes catalogue RLS and indexes. 002 adds administrator membership, authenticated access policies and product-image Storage access. 003 adds checkout fields, checks, delivery pincode mapping and rate-limit storage. 004 adds the historical capture ledger and partial unique index. 005 adds managed COD checks and events and revokes older payment/tracking execution paths. 006 moves hosted COD shipping to an approved shipping rule. 007 adds the guest lookup function without adding a table. The live registry contains all seven versions.
- The application stores carts in the browser. Orders store guest contact and the shipping address. Order items store the title, weight and price snapshots. Their product_id and variant_id have no catalogue FK. The hosted quote uses shipping_rules without an orders FK or mandatory delivery_pincodes mapping.
- Administrator identity comes from Supabase Auth and authorization from administrators membership through mb_is_admin. cod_order_events.actor_id has no Auth FK. Product and inventory updates operate on products and product_variants, including integer stock_qty and unique SKU. mb_manage_cod_order deducts stock at acceptance, leaves rejection stock unchanged, restores pre-dispatch cancellation stock and confirms COD payment at completion.
- Guest lookup uses an order reference and registered mobile number. mb_guest_order_status reads the current order, snapshots and latest event. mb_consume_commerce_budget uses tracking_budget to throttle attempts; the lookup exposes no customer fields or internal notes. There is no separate customer, cart, inventory, COD payment or guest lookup table.
- products.image_url is an application-level Storage reference. The physical Storage relationship is objects.bucket_id to buckets.id. Historical courier, tracking and online payment columns and the capture ledger remain in the database. The active application offers COD only.
- Live project-owned table names, column types, key mappings and nullability agree with the baseline plus migrations. Live orders.id, order_items.id, product_variants.id and shipping_rules.id have gen_random_uuid() defaults absent from the repository baseline. The diagram uses the live definitions. types/database.ts is an application projection. OrderRow omits checkout_key, checkout_fingerprint, tracking_code_digest, razorpay_order_id, courier_name and tracking_id. Its order_items relationship metadata omits the physical order FK. Some UI models narrow nullable product and variant columns.
- No project-owned enums or non-internal triggers were found. Supabase manages additional columns, checks, indexes and triggers on the included Auth and Storage tables independently of project migrations.

## Platform exclusions

The diagram includes all public and mb_private tables and the full schemas of the three directly relevant managed tables. The following platform tables do not back Maha Bhagwati application entities. The migration registry is used as verification evidence.

- **auth** — audit_log_entries, custom_oauth_providers, flow_state, identities, instances, mfa_amr_claims, mfa_challenges, mfa_factors, mfa_recovery_code_sets, mfa_recovery_codes, oauth_authorizations, oauth_client_states, oauth_clients, oauth_consents, one_time_tokens, refresh_tokens, saml_providers, saml_relay_states, schema_migrations, scim_tokens, scim_users, sessions, sso_domains, sso_providers, webauthn_challenges, webauthn_credentials.
- **storage** — bucket_lifecycle_states, buckets_analytics, buckets_vectors, lifecycle_abandoned_artifacts, migrations, s3_multipart_uploads, s3_multipart_uploads_parts, vector_indexes.
- **supabase_migrations** — schema_migrations.

Remaining platform schemas discovered — extensions, graphql, graphql_public, information_schema, realtime, vault.

## Access and validation

Public catalogue policies and administrator authorization are defined in migrations 001–002. The live role grants on application RPCs were checked.
- public.mb_advance_order — SECURITY DEFINER / none of the three application roles.
- public.mb_consume_commerce_budget — SECURITY DEFINER / service_role.
- public.mb_guest_order_status — SECURITY DEFINER / service_role.
- public.mb_is_admin — SECURITY DEFINER / authenticated.
- public.mb_manage_cod_order — SECURITY DEFINER / authenticated.
- public.mb_place_cod_order — SECURITY DEFINER / none of the three application roles.
- public.mb_quote_cod — SECURITY DEFINER / service_role.
- public.mb_quote_local_cod — SECURITY DEFINER / service_role.
- public.mb_record_payment_capture — SECURITY DEFINER / none of the three application roles.
- public.mb_recover_cod_receipt — SECURITY DEFINER / service_role.
- public.mb_submit_pending_cod — SECURITY DEFINER / service_role.
- public.mb_track_order — SECURITY DEFINER / none of the three application roles.
- public.mb_update_variant — SECURITY DEFINER / authenticated.

Draw.io XML and SVG were parsed. Every attribute label and PostgreSQL type and every editable connector endpoint were compared against the extracted catalog. The printable and raster exports use the same SVG geometry. The PDF was reopened and visually reviewed through Poppler, and the PNG was decoded and dimension-checked.

The migration reconciliation also programmatically matched all 71 project-owned column names, types and nullability settings, plus the source, target and deletion behavior for all six project-owned foreign keys. Supabase-managed Auth and Storage definitions were verified from the live catalog. The PNG is 5,520 × 2,840 pixels, and the landscape vector PDF contains exactly one page. The Draw.io connector markers use the editor's Entity Relation palette. [Draw.io ER marker definitions](https://github.com/jgraph/drawio/blob/dev/src/main/webapp/js/diagramly/sidebar/Sidebar-ER.js)
