import { sql } from "drizzle-orm";
import { drizzle, type MySql2Database } from "drizzle-orm/mysql2";
import mysql from "mysql2/promise";
import * as schema from "./schema";

const databaseUrl = process.env.DATABASE_URL?.trim();

let pool: mysql.Pool | null = null;
let dbInstance: MySql2Database<typeof schema> | null = null;

if (databaseUrl) {
  const isLocalHost =
    databaseUrl.includes("localhost") || databaseUrl.includes("127.0.0.1");
  pool = mysql.createPool({
    uri: databaseUrl,
    ...(isLocalHost ? { allowPublicKeyRetrieval: true } : {}),
  });
  dbInstance = drizzle(pool, { schema, mode: "default" });
}

export const db = dbInstance;

export function isDbConfigured(): boolean {
  return dbInstance !== null;
}

export async function checkDbHealth(): Promise<{
  configured: boolean;
  connected: boolean;
}> {
  if (!dbInstance) {
    return { configured: false, connected: false };
  }
  try {
    await dbInstance.execute(sql`SELECT 1`);
    return { configured: true, connected: true };
  } catch {
    return { configured: true, connected: false };
  }
}
