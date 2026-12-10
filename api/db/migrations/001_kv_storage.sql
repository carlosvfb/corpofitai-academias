-- 001: storage for the API on Vercel (STORAGE=postgres)
--
-- Paste this into the Neon SQL Editor and run it once, BEFORE the first deploy.
-- It is idempotent: running it again changes nothing.
--
-- The API keeps the openGym files (db.json, state-<uid>.json, coach/..., ephemeral.json, ...) one per row
-- of "KvFile". "rev" is the optimistic concurrency control: every write requires that the revision
-- read is still the current one (api/store/vfs.js). Sessions are NOT signed with anything stored here:
-- the key comes from the APP_SECRET environment variable.

CREATE TABLE IF NOT EXISTS "SchemaMigration" (
    "version"   TEXT        NOT NULL PRIMARY KEY,
    "appliedAt" TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS "KvFile" (
    "path"      TEXT         NOT NULL,
    "content"   TEXT         NOT NULL,
    "rev"       INTEGER      NOT NULL DEFAULT 1,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "KvFile_pkey" PRIMARY KEY ("path"),
    CONSTRAINT "KvFile_rev_positive" CHECK ("rev" >= 1)
);

INSERT INTO "SchemaMigration" ("version") VALUES ('001_kv_storage') ON CONFLICT ("version") DO NOTHING;
