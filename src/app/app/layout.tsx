import type { Metadata } from "next";
import { AppHeader } from "@/components/app/header";
import { requireViewer } from "@/lib/session";

export const metadata: Metadata = { title: "Reviews", robots: { index: false } };

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const viewer = await requireViewer();
  return (
    <>
      <AppHeader name={viewer.name} email={viewer.email} />
      {children}
    </>
  );
}
