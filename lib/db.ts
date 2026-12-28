import "server-only";
import { Pool, types, type QueryResultRow } from "pg";
import { env } from "@/lib/env";

// bigint ids and numeric measurements are small enough to read as numbers.
types.setTypeParser(types.builtins.INT8, Number);
types.setTypeParser(types.builtins.NUMERIC, Number);

const globalForDb = globalThis as typeof globalThis & { wardrobePool?: Pool };

function pool() {
  globalForDb.wardrobePool ??= new Pool({ connectionString: env("DATABASE_URL"), max: 5 });
  return globalForDb.wardrobePool;
}

export async function query<Row extends QueryResultRow>(text: string, params: unknown[] = []) {
  const result = await pool().query<Row>(text, params);
  return result.rows;
}

export async function queryOne<Row extends QueryResultRow>(text: string, params: unknown[] = []) {
  const rows = await query<Row>(text, params);
  return rows[0] ?? null;
}

export type Query = typeof query;

export async function transaction<T>(work: (run: Query) => Promise<T>): Promise<T> {
  const client = await pool().connect();
  try {
    await client.query("begin");
    const result = await work(async <Row extends QueryResultRow>(text: string, params: unknown[] = []) => {
      const { rows } = await client.query<Row>(text, params);
      return rows;
    });
    await client.query("commit");
    return result;
  } catch (error) {
    await client.query("rollback");
    throw error;
  } finally {
    client.release();
  }
}

export function isUniqueViolation(error: unknown) {
  return typeof error === "object" && error !== null && "code" in error && error.code === "23505";
}
