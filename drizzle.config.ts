import { defineConfig } from "drizzle-kit";

// Locally, credentials come from .env.local; in CI they come from the job env.
try {
  process.loadEnvFile(".env.local");
} catch {}

// Migrations use the session pooler (DIRECT_URL, port 5432): GitHub runners have
// no IPv6, and the transaction pooler (6543) can't run DDL in one session.
const url = process.env.DIRECT_URL ?? process.env.DATABASE_URL;

export default defineConfig({
  schema: "./src/db/schema.ts",
  out: "./drizzle",
  dialect: "postgresql",
  schemaFilter: ["public"],
  dbCredentials: { url: url ?? "postgres://placeholder@localhost:5432/postgres" },
  migrations: { schema: "drizzle", table: "__migraciones" },
  strict: true,
  verbose: true,
});
