import type { Metadata, Viewport } from "next";
import { Hanken_Grotesk, Newsreader } from "next/font/google";
import { headers } from "next/headers";
import { Providers } from "@/components/providers";
import "./globals.css";

const ui = Hanken_Grotesk({ subsets: ["latin"], variable: "--font-ui", display: "swap" });
const read = Newsreader({
  subsets: ["latin"],
  variable: "--font-read",
  display: "swap",
  axes: ["opsz"],
  style: ["normal", "italic"],
});

const description =
  "Spotcheck reads the documents you’ve been sent, compares them with your sources and shows you which sentences to check in the time you have.";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.APP_URL || "http://localhost:3000"),
  title: { default: "Spotcheck: know what to check", template: "%s · Spotcheck" },
  description,
  applicationName: "Spotcheck",
  openGraph: {
    title: "Spotcheck: know what to check",
    description,
    type: "website",
    images: [{ url: "/brand/og.png", width: 1200, height: 630, alt: "Spotcheck" }],
  },
  twitter: { card: "summary_large_image" },
  appleWebApp: { capable: true, title: "Spotcheck", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f4efe6" },
    { media: "(prefers-color-scheme: dark)", color: "#171411" },
  ],
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  return (
    <html lang="en" className={`${ui.variable} ${read.variable}`} suppressHydrationWarning>
      <body>
        <div className="ambient" aria-hidden>
          <i />
          <i />
          <i />
        </div>
        <Providers nonce={nonce}>{children}</Providers>
      </body>
    </html>
  );
}
