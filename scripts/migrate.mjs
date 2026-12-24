// Applies the SQL files in db/migrations that have not been applied yet.
// Run with: npm run db:migrate   (reads DATABASE_URL from .env.local)
//
// Each file runs once, in name order. The table "schema_migrations" remembers
// which files already ran, so running this twice is safe.
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Client } from "@neondatabase/serverless";

const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "db", "migrations");

if (!process.env.DATABASE_URL) {
  console.error("DATABASE_URL is not set. Put it in .env.local.");
  process.exit(1);
}

const client = new Client(process.env.DATABASE_URL);
await client.connect();
try {
  const host = new URL(process.env.DATABASE_URL).hostname;
  console.log(`Database host: ${host}`);

  await client.query(`
    create table if not exists schema_migrations (
      name       text primary key,
      applied_at timestamptz not null default now()
    )`);
  const done = new Set(
    (await client.query("select name from schema_migrations")).rows.map((row) => row.name),
  );

  const files = (await readdir(dir)).filter((name) => name.endsWith(".sql")).sort();
  let applied = 0;
  for (const name of files) {
    if (done.has(name)) continue;
    const sql = await readFile(path.join(dir, name), "utf8");
    // A transaction: either the whole file applies, or nothing does.
    await client.query("begin");
    try {
      await client.query(sql);
      await client.query("insert into schema_migrations (name) values ($1)", [name]);
      await client.query("commit");
    } catch (error) {
      await client.query("rollback");
      throw new Error(`${name} failed: ${error.message}`);
    }
    console.log(`applied ${name}`);
    applied += 1;
  }
  console.log(applied === 0 ? "Nothing to apply." : `Done: ${applied} file(s).`);
} finally {
  await client.end();
}
