import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { db } from "./db";
import * as schema from "./db/schema";

const trustedOrigins = (
  process.env.CORS_ORIGIN ||
  process.env.ALLOWED_ORIGIN ||
  "http://localhost:3000"
)
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

const authSecret = process.env.BETTER_AUTH_SECRET?.trim();

if (process.env.NODE_ENV === "production" && !authSecret) {
  throw new Error("BETTER_AUTH_SECRET must be set in production");
}

export const auth = db
  ? betterAuth({
      database: drizzleAdapter(db, {
        provider: "mysql",
        schema: {
          user: schema.users,
          session: schema.sessions,
          account: schema.accounts,
          verification: schema.verifications,
        },
      }),
      emailAndPassword: {
        enabled: true,
      },
      trustedOrigins,
      secret:
        authSecret ?? "writeup-ielts-dev-secret-change-in-production",
      baseURL: process.env.BETTER_AUTH_URL ?? "http://localhost:3001",
    })
  : null;
