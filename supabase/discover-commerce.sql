-- Read-only discovery. Run in the intended project using Supabase SQL Editor.
-- Review results before sharing. Expressions can contain private literals.
BEGIN TRANSACTION READ ONLY;

-- 01. Relations and RLS.
SELECT n.nspname AS schema_name, c.relname AS relation_name, c.relkind,
       c.relrowsecurity AS rls_enabled, c.relforcerowsecurity AS rls_forced,
       pg_get_userbyid(c.relowner) AS owner
FROM pg_class c
JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public' AND c.relkind IN ('r', 'p', 'v', 'm', 'f')
ORDER BY c.relname;

-- 02. Columns and exact PostgreSQL types.
SELECT c.relname AS relation_name, a.attnum, a.attname AS column_name,
       format_type(a.atttypid, a.atttypmod) AS postgres_type,
       NOT a.attnotnull AS nullable, pg_get_expr(d.adbin, d.adrelid) AS default_expression,
       a.attidentity AS identity_kind, a.attgenerated AS generated_kind,
       i.numeric_precision, i.numeric_scale
FROM pg_class c
JOIN pg_namespace n ON n.oid = c.relnamespace
JOIN pg_attribute a ON a.attrelid = c.oid AND a.attnum > 0 AND NOT a.attisdropped
LEFT JOIN pg_attrdef d ON d.adrelid = c.oid AND d.adnum = a.attnum
LEFT JOIN information_schema.columns i
  ON i.table_schema = n.nspname AND i.table_name = c.relname AND i.column_name = a.attname
WHERE n.nspname = 'public' AND c.relkind IN ('r', 'p', 'v', 'm', 'f')
ORDER BY c.relname, a.attnum;

SELECT c.relname AS relation_name, k.conname, k.contype, k.convalidated,
       pg_get_constraintdef(k.oid) AS definition
FROM pg_constraint k
JOIN pg_class c ON c.oid = k.conrelid
JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public'
ORDER BY c.relname, k.conname;

SELECT tablename, indexname, indexdef FROM pg_indexes
WHERE schemaname = 'public'
ORDER BY tablename, indexname;

-- 03. Policies and grants. Include Storage policies without reading objects.
SELECT schemaname, tablename, policyname, permissive, roles, cmd, qual, with_check
FROM pg_policies
WHERE schemaname IN ('public', 'storage')
ORDER BY schemaname, tablename, policyname;

SELECT table_schema, table_name, grantee, privilege_type, is_grantable
FROM information_schema.table_privileges
WHERE table_schema IN ('public', 'storage')
ORDER BY table_schema, table_name, grantee, privilege_type;

SELECT table_name, column_name, grantee, privilege_type, is_grantable
FROM information_schema.column_privileges
WHERE table_schema = 'public' AND grantee IN ('PUBLIC', 'anon', 'authenticated')
ORDER BY table_name, column_name, grantee, privilege_type;

SELECT c.relname AS relation_name, roles.role_name, p.privilege,
       has_schema_privilege(roles.role_name, n.oid, 'USAGE') AS schema_usage,
       has_table_privilege(roles.role_name, c.oid, p.privilege) AS table_access
FROM pg_class c
JOIN pg_namespace n ON n.oid = c.relnamespace
CROSS JOIN (VALUES ('anon'), ('authenticated')) AS roles(role_name)
CROSS JOIN (VALUES ('SELECT'), ('INSERT'), ('UPDATE'), ('DELETE')) AS p(privilege)
WHERE n.nspname = 'public' AND c.relkind IN ('r', 'p', 'v', 'm', 'f')
ORDER BY c.relname, roles.role_name, p.privilege;

-- 04. Functions, execution privileges, and triggers.
SELECT n.nspname AS schema_name, p.oid::regprocedure AS function_signature,
       pg_get_function_result(p.oid) AS result_type, p.prosecdef AS security_definer,
       pg_get_userbyid(p.proowner) AS owner, p.proconfig, p.proacl,
       has_function_privilege('anon', p.oid, 'EXECUTE') AS anon_execute,
       has_function_privilege('authenticated', p.oid, 'EXECUTE') AS authenticated_execute
FROM pg_proc p
JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname NOT IN ('pg_catalog', 'information_schema')
  AND n.nspname NOT LIKE 'pg_%' AND p.prokind = 'f'
  AND (n.nspname = 'public' OR p.prosecdef AND
        n.nspname NOT IN ('auth', 'storage', 'extensions', 'realtime'))
ORDER BY n.nspname, function_signature;

SELECT n.nspname AS schema_name, c.relname AS relation_name,
       t.tgname, t.tgenabled, t.tgfoid::regprocedure AS trigger_function,
       pg_get_triggerdef(t.oid) AS definition
FROM pg_trigger t
JOIN pg_class c ON c.oid = t.tgrelid
JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname IN ('public', 'storage') AND NOT t.tgisinternal
ORDER BY n.nspname, c.relname, t.tgname;

-- 05. Storage bucket configuration only.
SELECT id AS bucket_id, public AS public_bucket, file_size_limit, allowed_mime_types
FROM storage.buckets
ORDER BY id;

ROLLBACK;
