import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { SignInForm } from "@/components/app/auth-forms";
import { socialProviders } from "@/lib/auth";
import { env } from "@/lib/env";
import { mailEnabled } from "@/lib/mail";
import { getViewer } from "@/lib/session";

export const metadata: Metadata = { title: "Sign in" };

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[] }>;
}) {
  const { next } = await searchParams;
  // Only ever return to a page inside the app.
  const target = typeof next === "string" && /^\/app(?:[/?]|$)/.test(next) ? next : "/app";
  if (await getViewer()) redirect(target);
  return (
    <SignInForm
      providers={socialProviders}
      next={target}
      canReset={mailEnabled || env.NODE_ENV !== "production"}
    />
  );
}
