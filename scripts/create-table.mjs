#!/usr/bin/env node
/**
 * One-time setup: creates the `reviews` table over the direct Postgres connection.
 * Needs SUPABASE_URL + SUPABASE_DB_PASSWORD in .env.local (delete the password afterwards if you like).
 *
 * Usage: npm run db:create-table
 */

import { readFileSync, existsSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import pg from "pg";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");

function loadEnvFile() {
  const file = resolve(ROOT, ".env.local");
  if (!existsSync(file)) return;
  for (const line of readFileSync(file, "utf8").split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    let value = trimmed.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (!(key in process.env)) process.env[key] = value;
  }
}

loadEnvFile();

const SUPABASE_URL = (process.env.SUPABASE_URL || "").replace(/\/$/, "");
const DB_PASSWORD = process.env.SUPABASE_DB_PASSWORD || "";

if (!SUPABASE_URL || SUPABASE_URL.includes("YOUR-PROJECT-REF")) {
  console.error("✗ SUPABASE_URL is missing or a placeholder in .env.local");
  process.exit(1);
}
if (!DB_PASSWORD) {
  console.error("✗ SUPABASE_DB_PASSWORD is missing in .env.local");
  process.exit(1);
}

const projectRef = new URL(SUPABASE_URL).hostname.split(".")[0];
const host = `db.${projectRef}.supabase.co`;

const DDL = `
create table if not exists reviews (
  id              text primary key default gen_random_uuid()::text,
  employee_id     text not null,
  month           text not null,
  output_quality  int not null check (output_quality between 1 and 5),
  attendance      int not null check (attendance between 1 and 5),
  teamwork        int not null check (teamwork between 1 and 5),
  comment         text not null,
  created_at      timestamptz not null default now(),
  unique (employee_id, month)
);

alter table reviews enable row level security;

grant select, insert, update, delete on public.reviews to service_role;
`;

async function connect(secure) {
  const c = new pg.Client({
    host,
    port: 5432,
    user: "postgres",
    password: DB_PASSWORD,
    database: "postgres",
    ssl: secure ? { rejectUnauthorized: true } : { rejectUnauthorized: false },
    connectionTimeoutMillis: 20_000,
    statement_timeout: 30_000,
  });
  await c.connect();
  return c;
}

let client;
try {
  console.log(`Connecting to ${host} …`);
  try {
    client = await connect(true);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (/certificate|self-signed/i.test(message)) {
      console.warn(
        "! TLS verification failed (local proxy/firewall intercepting?). Retrying without cert verification…"
      );
      client = await connect(false);
    } else {
      throw error;
    }
  }
  await client.query(DDL);
  const { rows } = await client.query(
    "select column_name, data_type from information_schema.columns where table_schema='public' and table_name='reviews' order by ordinal_position"
  );
  console.log(`✓ reviews table ready (${rows.length} columns):`);
  for (const r of rows) console.log(`   - ${r.column_name} (${r.data_type})`);
} catch (error) {
  console.error(`✗ ${error instanceof Error ? error.message : error}`);
  process.exit(1);
} finally {
  if (client) await client.end().catch(() => {});
}
