import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";

type DbInstance = ReturnType<typeof drizzle>;

const globalForDb = globalThis as typeof globalThis & {
  __arenaNextJsPostgresqlPool?: Pool;
  __arenaNextJsPostgresqlDb?: DbInstance;
};

let poolInstance: Pool | undefined = globalForDb.__arenaNextJsPostgresqlPool;
let dbInstance: DbInstance | undefined = globalForDb.__arenaNextJsPostgresqlDb;

function getPool(): Pool {
  if (poolInstance) {
    return poolInstance;
  }

  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error("DATABASE_URL is required");
  }

  poolInstance = new Pool({
    connectionString: databaseUrl,
  });

  if (process.env.NODE_ENV !== "production") {
    globalForDb.__arenaNextJsPostgresqlPool = poolInstance;
  }

  return poolInstance;
}

function getDb(): DbInstance {
  if (dbInstance) {
    return dbInstance;
  }

  dbInstance = drizzle(getPool());

  if (process.env.NODE_ENV !== "production") {
    globalForDb.__arenaNextJsPostgresqlDb = dbInstance;
  }

  return dbInstance;
}

function createLazyProxy<T extends object>(getter: () => T): T {
  return new Proxy({} as T, {
    get(_target, prop) {
      const instance = getter();
      const value = Reflect.get(instance, prop, instance);
      return typeof value === "function" ? value.bind(instance) : value;
    },
    set(_target, prop, value) {
      const instance = getter();
      return Reflect.set(instance, prop, value, instance);
    },
    has(_target, prop) {
      return Reflect.has(getter(), prop);
    },
    ownKeys() {
      return Reflect.ownKeys(getter());
    },
    getOwnPropertyDescriptor(_target, prop) {
      return Reflect.getOwnPropertyDescriptor(getter(), prop);
    },
  });
}

export const pool: Pool = createLazyProxy(getPool);
export const db: DbInstance = createLazyProxy(getDb);
