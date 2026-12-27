import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import nodemailer from "nodemailer";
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

async function sendAuthEmail(params: {
  to: string;
  subject: string;
  html: string;
  logLabel: string;
  url: string;
}) {
  const from =
    process.env.EMAIL_FROM ?? "WriteUp IELTS <no-reply@writeup-ielts.local>";

  if (process.env.RESEND_API_KEY) {
    await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: params.to,
        subject: params.subject,
        html: params.html,
      }),
    });
  } else if (process.env.SMTP_HOST) {
    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT || 1025),
      secure: process.env.SMTP_SECURE === "true",
      connectionTimeout: 3000,
      greetingTimeout: 3000,
      socketTimeout: 3000,
      ...(process.env.SMTP_USER
        ? {
            auth: {
              user: process.env.SMTP_USER,
              pass: process.env.SMTP_PASS,
            },
          }
        : {}),
    });
    try {
      await transporter.sendMail({
        from,
        to: params.to,
        subject: params.subject,
        html: params.html,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      console.log(
        `[auth] SMTP failed, logging ${params.logLabel} for ${params.to}: ${params.url}`,
        message,
      );
    }
  } else {
    console.log(`[auth] ${params.logLabel} for ${params.to}: ${params.url}`);
  }
}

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
        requireEmailVerification: true,
        minPasswordLength: 8,
        maxPasswordLength: 128,
        async sendResetPassword({ user, url }) {
          await sendAuthEmail({
            to: user.email,
            subject: "Reset your WriteUp IELTS password",
            html: `<p>Click <a href="${url}">here</a> to reset your password. This link expires in 1 hour.</p>`,
            logLabel: "Password reset link",
            url,
          });
        },
      },
      emailVerification: {
        sendOnSignUp: true,
        autoSignInAfterVerification: true,
        async sendVerificationEmail({ user, url }) {
          await sendAuthEmail({
            to: user.email,
            subject: "Verify your WriteUp IELTS email",
            html: `<p>Click <a href="${url}">here</a> to verify your email address.</p>`,
            logLabel: "Email verification link",
            url,
          });
        },
      },
      session: {
        expiresIn: 60 * 60 * 24 * 7,
        updateAge: 60 * 60 * 24,
        cookieCache: {
          enabled: true,
          maxAge: 60 * 5,
        },
      },
      rateLimit: {
        enabled: true,
        window: 60,
        max: 100,
        customRules: {
          "/sign-in/email": { window: 60, max: 10 },
          "/sign-up/email": { window: 60, max: 5 },
          "/forget-password": { window: 60, max: 5 },
          "/reset-password": { window: 60, max: 5 },
        },
      },
      advanced: {
        useSecureCookies: process.env.NODE_ENV === "production",
        defaultCookieAttributes: {
          httpOnly: true,
          sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
          secure: process.env.NODE_ENV === "production",
        },
        ipAddress: {
          ipAddressHeaders: ["x-forwarded-for", "x-real-ip", "cf-connecting-ip"],
        },
      },
      socialProviders:
        process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET
          ? {
              google: {
                clientId: process.env.GOOGLE_CLIENT_ID,
                clientSecret: process.env.GOOGLE_CLIENT_SECRET,
              },
            }
          : undefined,
      trustedOrigins,
      secret:
        authSecret ?? "writeup-ielts-dev-secret-change-in-production",
      baseURL: process.env.BETTER_AUTH_URL ?? "http://localhost:3001",
    })
  : null;
