import { eq } from "drizzle-orm";
import type { Metadata } from "next";
import { SettingsView } from "@/components/app/settings-view";
import { db, schema } from "@/lib/db";
import { env } from "@/lib/env";
import { getSettings } from "@/lib/server/queries";
import { requireViewer } from "@/lib/session";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  const viewer = await requireViewer();
  const [settings, accounts] = await Promise.all([
    getSettings(viewer.id),
    db
      .select({ provider: schema.account.providerId })
      .from(schema.account)
      .where(eq(schema.account.userId, viewer.id)),
  ]);
  return (
    <SettingsView
      name={viewer.name}
      email={viewer.email}
      settings={settings}
      included={Boolean(env.ANTHROPIC_API_KEY)}
      hasPassword={accounts.some((a) => a.provider === "credential")}
    />
  );
}
