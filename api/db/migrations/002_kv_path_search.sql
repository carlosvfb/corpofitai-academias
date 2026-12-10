-- 002: index for looking up a profile's files (run after 001; idempotent)
--
-- Every API request loads the signed-in profile's files with  path LIKE '%<uid>%'  (state-<uid>.json,
-- coach/<uid>.json, share/<uid>.json...). A wildcard at the start cannot use the primary key's B-tree;
-- without this index Postgres reads the whole table, which grows by one row per file of every student.
-- pg_trgm is available on Neon on every plan.

CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE INDEX IF NOT EXISTS "KvFile_path_trgm" ON "KvFile" USING gin ("path" gin_trgm_ops);

INSERT INTO "SchemaMigration" ("version") VALUES ('002_kv_path_search') ON CONFLICT ("version") DO NOTHING;
