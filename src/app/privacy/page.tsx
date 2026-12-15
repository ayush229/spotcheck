import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/ui/logo";
import { ThemeToggle } from "@/components/ui/theme-toggle";

export const metadata: Metadata = { title: "Privacy" };

const SECTIONS = [
  [
    "What we keep",
    "Your name and email, the documents and sources you add, and the decisions and notes you make. If you add a Claude API key, we encrypt it before storing it and never show it again.",
  ],
  [
    "Who reads your documents",
    "Documents and sources are sent to Claude, made by Anthropic, to be analysed. They aren’t sent anywhere else. If you turn on web lookups, Claude also searches the web for claims about public facts.",
  ],
  [
    "Voice",
    "Dictation and reading aloud use your browser’s own speech features. Some browsers send audio to their maker to turn it into text. We only receive the text.",
  ],
  [
    "Sharing",
    "Reviews are private to your account. A receipt becomes visible to others only if you turn on its link, and you can turn the link off at any time.",
  ],
  [
    "Leaving",
    "You can download everything, or delete your account and all its data, from Settings. Deleting takes effect straight away.",
  ],
];

export default function PrivacyPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 pt-4 pb-24 sm:px-6">
      <header className="flex items-center justify-between">
        <Link href="/" className="rounded-lg"><Logo /></Link>
        <ThemeToggle />
      </header>
      <main className="pt-16">
        <h1 className="font-serif text-5xl tracking-[-0.03em]">Privacy</h1>
        <dl className="mt-10">
          {SECTIONS.map(([title, text]) => (
            <div key={title} className="grid gap-x-10 gap-y-2 border-t border-line py-7 sm:grid-cols-[12rem_1fr]">
              <dt className="font-serif text-xl">{title}</dt>
              <dd className="leading-relaxed text-ink-2">{text}</dd>
            </div>
          ))}
        </dl>
      </main>
    </div>
  );
}
