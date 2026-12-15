"use client";
import { Camera, FileUp, Loader2, Plus, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { DictateButton } from "@/components/voice/dictate-button";
import { Button } from "@/components/ui/button";
import { Field, inputClass } from "@/components/ui/field";
import { FileIcon } from "@/components/ui/file-icon";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/cn";
import { ACCEPT, countWords, LIMITS } from "@/lib/limits";
import type { ReviewMode } from "@/lib/review/types";
import { createReview } from "@/lib/server/actions";
import { readFile, type ReadFile } from "./upload";

interface SourceItem {
  id: string;
  name: string;
  file?: ReadFile;
}

const MODES: { value: ReviewMode; label: string }[] = [
  { value: "review", label: "Something I was sent" },
  { value: "preflight", label: "My own draft" },
];

export function Composer({
  webChecks, minutes, connected,
}: {
  webChecks: boolean;
  minutes: number;
  connected: boolean;
}) {
  const router = useRouter();
  const [mode, setMode] = useState<ReviewMode>("review");
  const [text, setText] = useState("");
  const [file, setFile] = useState<ReadFile | null>(null);
  const [reading, setReading] = useState<string | null>(null);
  const [author, setAuthor] = useState("");
  const [brief, setBrief] = useState("");
  const [sources, setSources] = useState<SourceItem[]>([]);
  const [pasting, setPasting] = useState(false);
  const [pasted, setPasted] = useState("");
  const [web, setWeb] = useState(webChecks);
  const [over, setOver] = useState(false);
  const [busy, setBusy] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const cameraInput = useRef<HTMLInputElement>(null);
  const sourceInput = useRef<HTMLInputElement>(null);

  const content = file?.content ?? text;
  const words = countWords(content);
  const loadingSources = sources.some((s) => !s.file);
  const preflight = mode === "preflight";

  const addDocument = async (next: File | undefined) => {
    if (!next) return;
    setReading(next.name);
    try {
      setFile(await readFile(next));
    } catch (error) {
      toast.error((error as Error).message);
    } finally {
      setReading(null);
    }
  };

  const addSources = async (files: File[]) => {
    const room = LIMITS.sources - sources.length;
    if (files.length > room) toast.error(`You can add up to ${LIMITS.sources} sources.`);
    await Promise.all(
      files.slice(0, Math.max(0, room)).map(async (next) => {
        const id = crypto.randomUUID();
        setSources((all) => [...all, { id, name: next.name }]);
        try {
          const read = await readFile(next);
          if (read.content.length > LIMITS.sourceChars) {
            throw new Error(`${next.name} is too long. Add only the part that matters.`);
          }
          setSources((all) => all.map((s) => (s.id === id ? { ...s, name: read.name, file: read } : s)));
        } catch (error) {
          setSources((all) => all.filter((s) => s.id !== id));
          toast.error((error as Error).message);
        }
      }),
    );
  };

  // Dropping a file anywhere on the page works; the first one becomes the document.
  const drop = useRef<(files: File[]) => void>(() => {});
  useEffect(() => {
    drop.current = (files) => {
      if (!files.length) return;
      if (content) void addSources(files);
      else {
        void addDocument(files[0]);
        if (files.length > 1) void addSources(files.slice(1));
      }
    };
  });
  useEffect(() => {
    let depth = 0;
    const hasFiles = (e: DragEvent) => e.dataTransfer?.types.includes("Files");
    const enter = (e: DragEvent) => hasFiles(e) && (depth++, setOver(true));
    const leave = (e: DragEvent) => hasFiles(e) && --depth <= 0 && ((depth = 0), setOver(false));
    const hover = (e: DragEvent) => hasFiles(e) && e.preventDefault();
    const land = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      depth = 0;
      setOver(false);
      drop.current([...e.dataTransfer!.files]);
    };
    window.addEventListener("dragenter", enter);
    window.addEventListener("dragleave", leave);
    window.addEventListener("dragover", hover);
    window.addEventListener("drop", land);
    return () => {
      window.removeEventListener("dragenter", enter);
      window.removeEventListener("dragleave", leave);
      window.removeEventListener("dragover", hover);
      window.removeEventListener("drop", land);
    };
  }, []);

  const submit = async () => {
    setBusy(true);
    const result = await createReview({
      mode,
      title: "",
      author: preflight ? "" : author,
      brief,
      content,
      contentKind: file?.kind ?? "text",
      webChecks: web,
      minutes,
      sources: sources.flatMap((s) => (s.file ? [{ ...s.file, name: s.name }] : [])),
    });
    if (result.ok) router.push(`/app/reviews/${result.data.id}`);
    else {
      toast.error(result.error);
      setBusy(false);
    }
  };

  return (
    <main className="mx-auto max-w-3xl px-4 pt-10 pb-24 sm:px-6 sm:pt-14">
      <h1 className="font-serif text-[2.2rem] leading-[1.06] tracking-[-0.025em] sm:text-5xl">
        {preflight ? "Check it before you send it" : "What do you need to review?"}
      </h1>

      <div className="glass mt-6 inline-flex rounded-2xl p-1" role="radiogroup" aria-label="What are you checking?">
        {MODES.map(({ value, label }) => (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={mode === value}
            onClick={() => setMode(value)}
            className={cn("relative h-10 rounded-xl px-3.5 text-[0.95rem] font-medium transition-colors", mode === value ? "text-ink" : "text-ink-2 hover:text-ink")}
          >
            {mode === value && (
              <motion.span layoutId="mode" className="absolute inset-0 rounded-xl bg-paper shadow-[0_0_0_1px_var(--line),0_4px_12px_-6px_rgb(var(--shadow)/0.35)]" />
            )}
            <span className="relative">{label}</span>
          </button>
        ))}
      </div>

      {!connected && (
        <div className="glass mt-5 flex flex-wrap items-center justify-between gap-3 rounded-3xl py-3 pr-3 pl-5">
          <p className="text-ink-2">Connect Claude with an API key to start your first review.</p>
          <Button asChild size="sm"><Link href="/app/settings#claude">Connect Claude</Link></Button>
        </div>
      )}

      {/* the document */}
      <section className={cn("sheet relative mt-5 overflow-hidden rounded-[1.75rem] transition-shadow duration-300", over && "shadow-[0_0_0_2px_var(--clay),0_30px_80px_-30px_var(--clay)]")}>
        <AnimatePresence mode="wait" initial={false}>
          {reading ? (
            <motion.div key="reading" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="grid h-72 place-items-center text-center" role="status">
              <div>
                <Loader2 className="mx-auto size-7 animate-spin text-clay" aria-hidden />
                <p className="mt-3 max-w-xs truncate px-4 text-ink-2">Reading {reading}</p>
              </div>
            </motion.div>
          ) : file ? (
            <motion.div key="file" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="p-5 sm:p-6">
              <div className="flex items-center gap-4">
                <FileIcon kind={file.kind} className="h-12" />
                <div className="min-w-0 grow">
                  <p className="truncate text-lg font-medium">{file.name}</p>
                  <p className="text-sm text-ink-2">{words.toLocaleString("en-US")} words</p>
                </div>
                <Button variant="ghost" size="icon" aria-label={`Remove ${file.name}`} onClick={() => setFile(null)}>
                  <X className="size-5" aria-hidden />
                </Button>
              </div>
              <p className="mt-4 line-clamp-5 border-t border-line pt-4 font-serif leading-relaxed whitespace-pre-line text-ink-2">
                {file.content.replace(/^#+\s+/gm, "").slice(0, 700)}
              </p>
            </motion.div>
          ) : (
            <motion.div key="text" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <label htmlFor="document" className="sr-only">Document</label>
              <textarea
                id="document"
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="Paste a report, proposal, contract or long email here. Or drop in a file."
                className="scrollbar-slim block h-64 w-full resize-y bg-transparent px-5 pt-5 pb-2 font-serif text-[1.12rem] leading-relaxed outline-none sm:px-7 sm:pt-6"
              />
              <div className="flex flex-wrap items-center gap-2 border-t border-line p-3 sm:px-4">
                <Button variant="soft" onClick={() => fileInput.current?.click()}>
                  <FileUp className="size-4.5" aria-hidden /> Choose a file
                </Button>
                <Button variant="soft" className="pointer-fine:hidden" onClick={() => cameraInput.current?.click()}>
                  <Camera className="size-4.5" aria-hidden /> Take a photo
                </Button>
                <DictateButton label="Dictate the text" onText={(said) => setText((t) => `${t}${t && !/\s$/.test(t) ? " " : ""}${said}`)} />
                <span className="ml-auto pr-1 text-sm text-ink-3 tabular-nums">
                  {words > 0 ? `${words.toLocaleString("en-US")} words` : "PDF, Word, PowerPoint, Excel or image"}
                </span>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
        <input ref={fileInput} type="file" accept={ACCEPT} hidden onChange={(e) => { void addDocument(e.target.files?.[0]); e.target.value = ""; }} />
        <input ref={cameraInput} type="file" accept="image/*" capture="environment" hidden onChange={(e) => { void addDocument(e.target.files?.[0]); e.target.value = ""; }} />
      </section>

      {/* what it’s for */}
      <section className="mt-8">
        <label htmlFor="brief" className="font-medium">
          {preflight ? "What should your reader do with it?" : "What do you have to decide?"}
        </label>
        <p className="mt-0.5 text-sm text-ink-2">This sets which mistakes matter most.</p>
        <div className="relative mt-2">
          <textarea
            id="brief"
            value={brief}
            onChange={(e) => setBrief(e.target.value)}
            rows={2}
            maxLength={2000}
            placeholder={preflight ? "Approve the budget for the spring campaign" : "Whether to approve $342,000 for new vans"}
            className={cn(inputClass, "block resize-none py-3 pr-14 leading-normal")}
          />
          <DictateButton className="absolute right-1.5 bottom-1.5" label="Dictate the purpose" onText={(said) => setBrief((t) => `${t}${t ? " " : ""}${said}`.slice(0, 2000))} />
        </div>
      </section>

      {/* sources */}
      <section className="mt-8">
        <h2 className="font-medium">Sources to check it against</h2>
        <p className="mt-0.5 text-sm text-ink-2">
          Data, quotes, contracts, earlier versions. Without any, Spotcheck can only point out what needs proof.
        </p>
        <ul className="mt-3 space-y-2">
          <AnimatePresence initial={false}>
            {sources.map((s) => (
              <motion.li
                key={s.id}
                layout
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.97 }}
                className="glass flex items-center gap-3 rounded-2xl py-2 pr-2 pl-3.5"
              >
                {s.file ? <FileIcon kind={s.file.kind} className="h-8" /> : <Loader2 className="mx-0.5 size-5 animate-spin text-clay" aria-hidden />}
                <span className="min-w-0 grow truncate">{s.name}</span>
                {s.file && <span className="text-sm text-ink-3 tabular-nums max-sm:hidden">{countWords(s.file.content).toLocaleString("en-US")} words</span>}
                <Button variant="ghost" size="icon" aria-label={`Remove ${s.name}`} onClick={() => setSources((all) => all.filter((x) => x.id !== s.id))}>
                  <X className="size-4.5" aria-hidden />
                </Button>
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>
        {pasting ? (
          <div className="glass mt-2 rounded-3xl p-3">
            <label htmlFor="pasted" className="sr-only">Source text</label>
            <textarea
              id="pasted"
              autoFocus
              value={pasted}
              onChange={(e) => setPasted(e.target.value)}
              maxLength={LIMITS.sourceChars}
              placeholder="Paste the source text"
              className={cn(inputClass, "scrollbar-slim block h-36 resize-y py-3")}
            />
            <div className="mt-2 flex justify-end gap-2">
              <Button variant="ghost" size="sm" onClick={() => { setPasting(false); setPasted(""); }}>Cancel</Button>
              <Button
                size="sm"
                disabled={!pasted.trim()}
                onClick={() => {
                  const body = pasted.trim();
                  const name = body.split("\n")[0].replace(/^#+\s*/, "").slice(0, 60);
                  setSources((all) => [...all, { id: crypto.randomUUID(), name, file: { name, kind: "text", content: body } }]);
                  setPasting(false);
                  setPasted("");
                }}
              >
                Add source
              </Button>
            </div>
          </div>
        ) : (
          sources.length < LIMITS.sources && (
            <div className="mt-2 flex flex-wrap gap-2">
              <Button variant="soft" onClick={() => sourceInput.current?.click()}>
                <Plus className="size-4.5" aria-hidden /> Add files
              </Button>
              <Button variant="soft" onClick={() => setPasting(true)}>Paste text</Button>
            </div>
          )
        )}
        <input ref={sourceInput} type="file" accept={ACCEPT} multiple hidden onChange={(e) => { void addSources([...(e.target.files ?? [])]); e.target.value = ""; }} />
      </section>

      {!preflight && (
        <Field className="mt-8" label="Who sent it?" hint="Used to address your questions. You can leave this empty." value={author} onChange={(e) => setAuthor(e.target.value)} maxLength={80} autoComplete="off" />
      )}

      <div className="mt-8 flex items-center justify-between gap-6">
        <label htmlFor="web">
          <span className="block font-medium">Look up public facts on the web</span>
          <span className="mt-0.5 block text-sm text-ink-2">Only for claims about the outside world that your sources don’t cover.</span>
        </label>
        <Switch id="web" checked={web} onCheckedChange={setWeb} />
      </div>

      <div className="mt-10 flex flex-wrap items-center gap-4">
        <Button size="lg" busy={busy} disabled={words < 20 || Boolean(reading) || loadingSources || !connected} onClick={submit} className="max-sm:w-full">
          {preflight ? "Check my draft" : "Start the review"}
        </Button>
        {words > 0 && words < 20 && <p className="text-sm text-ink-2">Add at least 20 words.</p>}
      </div>
    </main>
  );
}
