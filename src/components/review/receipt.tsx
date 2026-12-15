import { Mark } from "@/components/ui/logo";
import type { ReceiptItem, ReceiptSnapshot } from "@/lib/review/types";
import { VerdictLabel } from "./labels";

const when = new Intl.DateTimeFormat("en-US", {
  dateStyle: "long",
  timeStyle: "short",
  timeZone: "UTC",
});

function spent(seconds: number) {
  if (seconds < 60) return "Under a minute";
  const minutes = Math.round(seconds / 60);
  return `${minutes} ${minutes === 1 ? "minute" : "minutes"}`;
}

export function Receipt({ data }: { data: ReceiptSnapshot }) {
  const accepted = data.items.filter((i) => i.decision === "verified");
  const asked = data.items.filter((i) => i.decision === "question");
  const skipped = data.items.filter((i) => !i.decision || i.decision === "skipped");
  const groups: { title: string; items: ReceiptItem[]; detailed: boolean }[] = [
    { title: "Accepted", items: accepted, detailed: true },
    { title: "Sent back as questions", items: asked, detailed: true },
    { title: "Not checked by a person", items: skipped, detailed: false },
  ];
  return (
    <article className="sheet rounded-[1.75rem] px-5 py-8 sm:px-12 sm:py-12">
      <div className="flex items-start justify-between gap-6">
        <div>
          <p className="text-ink-2">Review receipt</p>
          <h1 className="mt-1 font-serif text-[2rem] leading-[1.12] tracking-[-0.02em] sm:text-[2.4rem]">
            {data.title}
          </h1>
          {data.author && <p className="mt-2 text-ink-2">Written by {data.author}</p>}
        </div>
        <Mark className="size-12 shrink-0" />
      </div>

      <dl className="mt-8 grid gap-x-10 gap-y-5 border-y border-line py-6 sm:grid-cols-2">
        <Item label="Signed off by">
          <span className="font-serif text-2xl italic">{data.signedBy}</span>
        </Item>
        <Item label="Date">{when.format(new Date(data.signedAt))} UTC</Item>
        <Item label="Time spent reviewing">{spent(data.activeSeconds)}</Item>
        <Item label="Claims checked">
          {accepted.length + asked.length} of {data.items.length}
        </Item>
        <Item label="Compared with">
          {data.sources.length ? data.sources.join(", ") : "No sources"}
        </Item>
        <Item label="Document fingerprint">
          <span className="text-sm break-words tabular-nums">
            {data.contentHash.match(/.{1,8}/g)!.join(" ")}
          </span>
        </Item>
      </dl>

      {groups.map(
        ({ title, items, detailed }) =>
          items.length > 0 && (
            <section key={title} className="mt-8">
              <h2 className="font-serif text-xl">
                {title} <span className="text-ink-3 tabular-nums">{items.length}</span>
              </h2>
              <ul className="mt-2 divide-y divide-line">
                {items.map((item, i) => (
                  <li key={i} className="break-inside-avoid py-3.5">
                    <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
                      <p className={detailed ? "font-medium" : "text-ink-2"}>{item.statement}</p>
                      <VerdictLabel verdict={item.verdict} className="text-sm" />
                    </div>
                    {detailed && item.evidence[0] && (
                      <p className="mt-1 text-sm text-ink-2">
                        {item.evidence[0].title}: “{item.evidence[0].quote}”
                      </p>
                    )}
                    {item.note && <p className="mt-1.5 font-serif italic">{item.note}</p>}
                  </li>
                ))}
              </ul>
            </section>
          ),
      )}
    </article>
  );
}

function Item({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-sm text-ink-3">{label}</dt>
      <dd className="mt-0.5">{children}</dd>
    </div>
  );
}
