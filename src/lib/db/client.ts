// The one place that opens a database connection. Server code only:
// DATABASE_URL contains the database password and must never reach a browser.
import { neon } from "@neondatabase/serverless";

/** A function for running SQL: db()`select ... where id = ${id}`. */
export function db() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set");
  return neon(url);
}
