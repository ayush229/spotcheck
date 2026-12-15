import "server-only";
import { z } from "zod";

const optional = z
  .string()
  .optional()
  .transform((v) => (v && v.trim() ? v.trim() : undefined));

const schema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  APP_URL: optional,
  APP_SECRET: optional,
  DATABASE_URL: optional,
  PGLITE_DIR: z.string().default(".data/pg"),
  ANTHROPIC_API_KEY: optional,
  ANTHROPIC_BASE_URL: optional,
  SPOTCHECK_MODEL_DEEP: z.string().default("claude-opus-5-5"),
  SPOTCHECK_MODEL_FAST: z.string().default("claude-sonnet-5-5"),
  GOOGLE_CLIENT_ID: optional,
  GOOGLE_CLIENT_SECRET: optional,
  GITHUB_CLIENT_ID: optional,
  GITHUB_CLIENT_SECRET: optional,
  SMTP_URL: optional,
  MAIL_FROM: z.string().default("Spotcheck <no-reply@localhost>"),
  REVIEWS_PER_DAY: z.coerce.number().int().positive().default(40),
});

const parsed = schema.parse(process.env);
const isBuild = process.env.NEXT_PHASE === "phase-production-build";

if (parsed.NODE_ENV === "production" && !isBuild) {
  if (!parsed.APP_SECRET || parsed.APP_SECRET.length < 32) {
    throw new Error("APP_SECRET must be set to at least 32 random characters in production.");
  }
  if (!parsed.APP_URL) {
    throw new Error("APP_URL must be set to the public origin in production.");
  }
}

export const env = {
  ...parsed,
  APP_URL: parsed.APP_URL ?? "http://localhost:3000",
  APP_SECRET: parsed.APP_SECRET ?? "local-development-secret-not-for-production-use",
};
