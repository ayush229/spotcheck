import "server-only";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { db, schema } from "@/lib/db";
import { env } from "@/lib/env";
import { mailEnabled, sendMail } from "@/lib/mail";
import { seedSampleReview } from "@/lib/server/seed";

export const socialProviders = {
  google: Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET),
  github: Boolean(env.GITHUB_CLIENT_ID && env.GITHUB_CLIENT_SECRET),
};

export const auth = betterAuth({
  appName: "Spotcheck",
  baseURL: env.APP_URL,
  secret: env.APP_SECRET,
  trustedOrigins: [env.APP_URL],
  telemetry: { enabled: false },
  database: drizzleAdapter(db, { provider: "pg", schema }),
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 10,
    maxPasswordLength: 128,
    requireEmailVerification: mailEnabled,
    revokeSessionsOnPasswordReset: true,
    resetPasswordTokenExpiresIn: 60 * 60,
    sendResetPassword: async ({ user, url }) => {
      await sendMail({
        to: user.email,
        subject: "Reset your Spotcheck password",
        heading: "Choose a new password",
        body: "This link works once and expires in an hour. If you didn’t ask for it, you can ignore this email.",
        action: { label: "Reset password", url },
      });
    },
  },
  emailVerification: {
    sendOnSignUp: mailEnabled,
    autoSignInAfterVerification: true,
    sendVerificationEmail: async ({ user, url }) => {
      await sendMail({
        to: user.email,
        subject: "Confirm your email for Spotcheck",
        heading: "Confirm your email",
        body: "One click and your account is ready.",
        action: { label: "Confirm email", url },
      });
    },
  },
  socialProviders: {
    ...(socialProviders.google && {
      google: { clientId: env.GOOGLE_CLIENT_ID!, clientSecret: env.GOOGLE_CLIENT_SECRET! },
    }),
    ...(socialProviders.github && {
      github: { clientId: env.GITHUB_CLIENT_ID!, clientSecret: env.GITHUB_CLIENT_SECRET! },
    }),
  },
  session: {
    expiresIn: 60 * 60 * 24 * 30,
    updateAge: 60 * 60 * 24,
  },
  rateLimit: {
    enabled: true,
    storage: "database",
    window: 60,
    max: 100,
    customRules: {
      "/sign-in/email": { window: 60, max: 8 },
      "/sign-up/email": { window: 60, max: 6 },
      "/request-password-reset": { window: 300, max: 4 },
    },
  },
  user: { deleteUser: { enabled: true } },
  databaseHooks: {
    user: {
      create: {
        after: async (user) => {
          await db.insert(schema.userSettings).values({ userId: user.id }).onConflictDoNothing();
          await seedSampleReview(user.id);
        },
      },
    },
  },
  plugins: [nextCookies()],
});
