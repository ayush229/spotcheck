import "server-only";
import path from "node:path";
import { mkdirSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { drizzle as drizzlePglite } from "drizzle-orm/pglite";
import { migrate as migratePglite } from "drizzle-orm/pglite/migrator";
import { drizzle as drizzlePostgres, type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import { migrate as migratePostgres } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";
import { env } from "@/lib/env";
import * as schema from "./schema";

export type Database = PostgresJsDatabase<typeof schema>;

interface Handle {
  db: Database;
  migrate: () => Promise<void>;
}

const migrationsFolder = path.join(process.cwd(), "drizzle");

function connect(): Handle {
  if (env.DATABASE_URL) {
    const url = env.DATABASE_URL;
    const client = postgres(url, { max: 10, idle_timeout: 30, connect_timeout: 15 });
    const db = drizzlePostgres(client, { schema });
    return {
      db,
      migrate: async () => {
        // One connection holds the lock so parallel instances don’t migrate at once.
        const single = postgres(url, { max: 1 });
        try {
          await single`select pg_advisory_lock(727274)`;
          await migratePostgres(drizzlePostgres(single), { migrationsFolder });
          await single`select pg_advisory_unlock(727274)`;
        } finally {
          await single.end();
        }
      },
    };
  }

  const dir = path.resolve(/* turbopackIgnore: true */ process.cwd(), env.PGLITE_DIR);
  mkdirSync(dir, { recursive: true });
  const db = drizzlePglite(new PGlite(dir), { schema });
  return {
    db: db as unknown as Database,
    migrate: () => migratePglite(db, { migrationsFolder }),
  };
}

const store = globalThis as unknown as {
  __spotcheckDb?: Handle;
  __spotcheckReady?: Promise<void>;
};

const handle = () => (store.__spotcheckDb ??= connect());

/** Resolves once the schema is up to date. Safe to call repeatedly. */
export function ready(): Promise<void> {
  store.__spotcheckReady ??= handle()
    .migrate()
    .catch((error) => {
      store.__spotcheckReady = undefined;
      throw error;
    });
  return store.__spotcheckReady;
}

// Connects on first use, so importing this module during a build touches nothing.
export const db = new Proxy({} as Database, {
  get(_, key) {
    const target = handle().db;
    const value = Reflect.get(target, key);
    return typeof value === "function" ? value.bind(target) : value;
  },
});

export { schema };
