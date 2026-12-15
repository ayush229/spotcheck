import Link from "next/link";
import { ClaimDemo, LiveDemo, MapDemo, SpotTheMistake } from "@/components/landing/live-demo";
import { ROLE, ROLE_ORDER } from "@/components/review/labels";
import { ConcernScale } from "@/components/review/panel-view";
import { ClaudeIcon } from "@/components/ui/brand-icons";
import { Button } from "@/components/ui/button";
import { FileIcon } from "@/components/ui/file-icon";
import { Logo, Mark } from "@/components/ui/logo";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { buildSample } from "@/lib/review/sample";
import { getViewer } from "@/lib/session";

const sample = buildSample();
const data = { content: sample.content, claims: sample.claims, sources: sample.sources };
const debated = sample.claims.find((c) => c.id === "ask")!;

const cite =
  "underline decoration-line-strong decoration-1 underline-offset-4 hover:decoration-clay hover:text-ink";

const FILES = [
  { kind: "pdf", name: "PDF" },
  { kind: "doc", name: "Word" },
  { kind: "slides", name: "PowerPoint" },
  { kind: "sheet", name: "Excel" },
  { kind: "image", name: "Photos and scans" },
  { kind: "mail", name: "Email" },
];

export default async function HomePage() {
  const viewer = await getViewer();
  const start = viewer ? "/app" : "/sign-up";
  const startLabel = viewer ? "Open your reviews" : "Create your account";

  return (
    <>
      <header className="sticky top-0 z-30 px-3 pt-3 sm:px-5">
        <div className="glass-strong mx-auto flex h-14 max-w-[86rem] items-center gap-1 rounded-[1.25rem] pr-2 pl-3.5">
          <Link href="/" className="grow" aria-label="Spotcheck home">
            <Logo />
          </Link>
          <ThemeToggle className="size-10" />
          {viewer ? (
            <Button asChild size="sm">
              <Link href="/app">Open app</Link>
            </Button>
          ) : (
            <>
              <Button asChild size="sm" variant="ghost">
                <Link href="/sign-in">Sign in</Link>
              </Button>
              <Button asChild size="sm" className="max-sm:hidden">
                <Link href="/sign-up">Create account</Link>
              </Button>
            </>
          )}
        </div>
      </header>

      <main>
        <section className="mx-auto grid max-w-[84rem] gap-x-14 gap-y-10 px-4 pt-10 sm:px-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:pt-16">
          <div className="lg:sticky lg:top-28 lg:self-start lg:pb-24">
            <h1 className="font-serif text-[clamp(2.9rem,6.6vw,5.6rem)] leading-[0.94] font-normal tracking-[-0.042em]">
              You don’t have to check all of it.
            </h1>
            <p className="mt-6 max-w-[30rem] text-[1.15rem] leading-relaxed text-ink-2 sm:text-[1.25rem]">
              Someone sent you a polished AI-written document. Spotcheck compares it with your sources
              and shows you which sentences to check in the time you have.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-3">
              <Button asChild size="lg">
                <Link href={start}>{startLabel}</Link>
              </Button>
              <p className="text-ink-2">
                Or try this one: <span className="max-lg:hidden">drag the slider, then select a highlight.</span>
                <span className="lg:hidden">move the slider below, then tap a highlight.</span>
              </p>
            </div>
          </div>
          <LiveDemo data={data} />
        </section>

        <section className="mx-auto max-w-[72rem] px-4 pt-24 sm:px-6 sm:pt-32">
          <p className="font-serif text-[clamp(1.75rem,3.9vw,3.3rem)] leading-[1.16] tracking-[-0.024em]">
            AI made writing fast and left the checking to you.{" "}
            <strong className="font-medium text-clay-ink">77% of people</strong> say AI-generated work takes
            longer to review than human work, and <strong className="font-medium text-clay-ink">66%</strong> say
            reviewing other people’s adds to their load.
          </p>
          <p className="mt-6 max-w-2xl text-ink-2">
            Both figures come from GoTo’s{" "}
            <a className={cite} href="https://www.goto.com/blog/pulse-of-work-2026" target="_blank" rel="noopener noreferrer">
              Pulse of Work 2026
            </a>
            . Anthropic’s{" "}
            <a className={cite} href="https://www.anthropic.com/research/working-with-ai" target="_blank" rel="noopener noreferrer">
              study of 58 companies
            </a>{" "}
            found the same: the volume of AI output “swamped scarce human attention.”
          </p>
        </section>

        <section className="mx-auto grid max-w-[78rem] items-center gap-x-16 gap-y-10 px-4 pt-24 sm:px-6 sm:pt-32 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
          <div>
            <h2 className="font-serif text-[clamp(2.1rem,4.4vw,3.6rem)] leading-[1.02] tracking-[-0.032em]">
              You decide first
            </h2>
            <p className="mt-5 max-w-md text-lg leading-relaxed text-ink-2">
              For every claim you see the exact words from your own files. Make your call, and only then
              does Spotcheck show what it found. In{" "}
              <a className={cite} href="https://arxiv.org/html/2502.08554v1" target="_blank" rel="noopener noreferrer">
                one study
              </a>
              , reading an AI’s explanation made people likelier to accept its answer, right or wrong.
            </p>
          </div>
          <ClaimDemo data={data} claimId="charging" />
        </section>

        <section className="mx-auto max-w-[78rem] px-4 pt-24 sm:px-6 sm:pt-32">
          <div className="glass grid gap-x-14 gap-y-8 rounded-[2.25rem] p-5 sm:p-10 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:p-14">
            <div className="self-center">
              <h2 className="font-serif text-[clamp(2.1rem,4.4vw,3.6rem)] leading-[1.02] tracking-[-0.032em]">
                One wrong number brings down four more
              </h2>
              <p className="mt-5 max-w-md text-lg leading-relaxed text-ink-2">
                The diesel bill in that proposal is off by $34,300. The savings use it, the payback uses the
                savings, and the recommendation rests on the payback. Find the claim that holds up the
                most and check that one.
              </p>
            </div>
            <MapDemo data={data} />
          </div>
        </section>

        <section className="mx-auto max-w-[72rem] px-4 pt-24 sm:px-6 sm:pt-32">
          <h2 className="max-w-3xl font-serif text-[clamp(2.1rem,4.4vw,3.6rem)] leading-[1.02] tracking-[-0.032em]">
            Three readers who don’t compare notes
          </h2>
          <p className="mt-5 max-w-xl text-lg leading-relaxed text-ink-2">
            Each one reads the document alone. Where they agree, you can move on. Where they split, look
            closer.
          </p>
          <div className="mt-12 border-t border-line-strong">
            <p className="pt-6 text-ink-2">“{debated.statement}”</p>
            <div className="mt-6 grid gap-x-10 gap-y-8 md:grid-cols-3">
              {ROLE_ORDER.map((role) => (
                <blockquote key={role}>
                  <p className="font-serif text-[1.45rem] leading-[1.28] tracking-[-0.012em]">
                    {debated.opinions.find((o) => o.role === role)!.note}
                  </p>
                  <footer className="mt-3 text-ink-2">
                    {ROLE[role].name}, who asks “{ROLE[role].asks}”
                  </footer>
                </blockquote>
              ))}
            </div>
            <div className="mt-10 max-w-xl">
              <ConcernScale claim={debated} />
              <div className="mt-2 flex justify-between text-sm text-ink-3">
                <span>No concern</span>
                <span>Serious concern</span>
              </div>
            </div>
          </div>
        </section>

        <section className="mx-auto grid max-w-[78rem] items-center gap-x-16 gap-y-10 px-4 pt-24 sm:px-6 sm:pt-32 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
          <SpotTheMistake />
          <div className="max-lg:order-first">
            <h2 className="font-serif text-[clamp(2.1rem,4.4vw,3.6rem)] leading-[1.02] tracking-[-0.032em]">
              Reviewing, or rubber-stamping?
            </h2>
            <p className="mt-5 max-w-md text-lg leading-relaxed text-ink-2">
              Practice mode hides a few believable mistakes in a document and times you while you look for
              them. Use one of ours or a copy of your own.
            </p>
          </div>
        </section>

        <section className="mx-auto max-w-[72rem] px-4 pt-24 sm:px-6 sm:pt-32">
          <dl className="grid gap-x-14 gap-y-12 md:grid-cols-2">
            {[
              [
                "Send it back in one message",
                "Mark the claims you can’t accept. Spotcheck turns them into numbered questions for the author, each with the passage that raised it.",
              ],
              [
                "Keep a record",
                "Sign off and get a receipt of what you checked, what you skipped and how long you took. Print it or share a link.",
              ],
              [
                "Check your own draft first",
                "See how many minutes it would cost your reader, which claims need a source, and a version that fits on one page.",
              ],
              [
                "Use your voice",
                "Dictate your notes, or have the checklist read to you while you follow along in the document.",
              ],
            ].map(([title, text]) => (
              <div key={title} className="border-t border-line-strong pt-5">
                <dt className="font-serif text-[1.6rem] leading-tight tracking-[-0.016em]">{title}</dt>
                <dd className="mt-2.5 max-w-md leading-relaxed text-ink-2">{text}</dd>
              </div>
            ))}
          </dl>
          <ul className="mt-16 flex flex-wrap items-center gap-x-9 gap-y-5" aria-label="File types you can use">
            {FILES.map(({ kind, name }) => (
              <li key={kind} className="flex items-center gap-2.5 text-ink-2">
                <FileIcon kind={kind} /> {name}
              </li>
            ))}
          </ul>
        </section>

        <section className="mx-auto max-w-[78rem] px-4 pt-24 sm:px-6 sm:pt-32">
          <div className="relative overflow-hidden rounded-[2.5rem] bg-[linear-gradient(140deg,#e59672,#c6613f_42%,#7f2f17)] px-6 py-16 text-[#fff6ee] shadow-[inset_0_1px_0_rgb(255_255_255/0.45),0_50px_90px_-50px_#8d3a1f] sm:px-14 sm:py-24">
            <Mark className="absolute -right-10 -bottom-20 size-72 text-white/25 sm:-right-4 sm:-bottom-24 sm:size-[26rem]" />
            <div className="relative max-w-xl">
              <h2 className="font-serif text-[clamp(2.4rem,5.4vw,4.4rem)] leading-[0.98] tracking-[-0.036em]">
                What’s waiting in your inbox?
              </h2>
              <Button
                asChild
                size="lg"
                className="mt-9 bg-[#fff6ee] text-[#7f2f17] shadow-[0_14px_30px_-12px_rgb(60_15_0/0.7)] hover:bg-white"
              >
                <Link href={start}>{startLabel}</Link>
              </Button>
            </div>
          </div>
        </section>
      </main>

      <footer className="mx-auto flex max-w-[78rem] flex-wrap items-center justify-between gap-x-8 gap-y-4 px-4 pt-12 pb-10 text-sm text-ink-2 sm:px-6">
        <Logo className="text-lg" />
        <p className="flex items-center gap-2">
          <ClaudeIcon className="size-4" /> Runs on Claude
        </p>
        <Link href="/privacy" className={cite}>
          Privacy
        </Link>
      </footer>
    </>
  );
}
