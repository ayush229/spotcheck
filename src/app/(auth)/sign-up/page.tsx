import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { SignUpForm } from "@/components/app/auth-forms";
import { socialProviders } from "@/lib/auth";
import { getViewer } from "@/lib/session";

export const metadata: Metadata = { title: "Create your account" };

export default async function SignUpPage() {
  if (await getViewer()) redirect("/app");
  return <SignUpForm providers={socialProviders} />;
}
