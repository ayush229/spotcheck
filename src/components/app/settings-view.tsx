"use client";
import { ArrowUpRight, Download, Monitor, Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { useRouter } from "next/navigation";
import { useState, useSyncExternalStore } from "react";
import { toast } from "sonner";
import { STOPS } from "@/components/review/budget-dock";
import { ClaudeIcon } from "@/components/ui/brand-icons";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Switch } from "@/components/ui/switch";
import { authClient } from "@/lib/auth-client";
import { cn } from "@/lib/cn";
import { removeApiKey, saveApiKey, updatePreferences } from "@/lib/server/actions";
import type { Settings } from "@/lib/server/queries";

const never = () => () => {};
const THEMES = [
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
  { value: "system", label: "Match device", icon: Monitor },
];

type Preferences = Pick<Settings, "commitFirst" | "webChecks" | "defaultMinutes">;

export function SettingsView({
  name, email, settings, included, hasPassword,
}: {
  name: string;
  email: string;
  settings: Settings;
  /** This installation already has a Claude account everyone shares. */
  included: boolean;
  hasPassword: boolean;
}) {
  const router = useRouter();
  const { theme, setTheme } = useTheme();
  const mounted = useSyncExternalStore(never, () => true, () => false);
  const [prefs, setPrefs] = useState<Preferences>(settings);
  const [fullName, setFullName] = useState(name);
  const [busy, setBusy] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const save = async (patch: Partial<Preferences>) => {
    const before = prefs;
    setPrefs({ ...prefs, ...patch });
    const result = await updatePreferences(patch);
    if (!result.ok) {
      setPrefs(before);
      toast.error(result.error);
    }
  };

  const saveName = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const { error } = await authClient.updateUser({ name: fullName.trim() });
    setBusy(false);
    if (error) return void toast.error(error.message ?? "Your name couldn’t be saved.");
    toast.success("Name saved");
    router.refresh();
  };

  return (
    <main className="mx-auto max-w-3xl px-4 pt-10 pb-24 sm:px-6 sm:pt-14">
      <h1 className="mb-8 font-serif text-[2.4rem] leading-none tracking-[-0.025em] sm:text-5xl">
        Settings
      </h1>

      <Section id="claude" title="Claude">
        <ClaudeKey initialHint={settings.keyHint} included={included} />
      </Section>

      <Section title="Reviewing">
        <Toggle
          id="commit"
          label="Make my own call first"
          detail="See the sources, decide, then see what Spotcheck found. It keeps your judgement sharp."
          checked={prefs.commitFirst}
          onChange={(on) => save({ commitFirst: on })}
        />
        <Toggle
          id="web"
          label="Look up public facts on the web"
          detail="The default for new reviews. You can change it each time."
          checked={prefs.webChecks}
          onChange={(on) => save({ webChecks: on })}
        />
        <div className="flex items-center justify-between gap-6">
          <label htmlFor="minutes" className="font-medium">
            Time I usually have
          </label>
          <select
            id="minutes"
            value={prefs.defaultMinutes}
            onChange={(e) => save({ defaultMinutes: Number(e.target.value) })}
            className="h-11 rounded-2xl border border-line bg-paper px-3.5"
          >
            {STOPS.map((m) => (
              <option key={m} value={m}>
                {m} {m === 1 ? "minute" : "minutes"}
              </option>
            ))}
          </select>
        </div>
      </Section>

      <Section title="Appearance">
        <div
          className="glass grid grid-cols-3 gap-1 rounded-2xl p-1"
          role="radiogroup"
          aria-label="Theme"
        >
          {THEMES.map(({ value, label, icon: Icon }) => {
            const on = mounted && theme === value;
            return (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => setTheme(value)}
                className={cn(
                  "flex h-11 items-center justify-center gap-2 rounded-xl text-sm font-medium transition-colors",
                  on ? "bg-paper shadow-[0_0_0_1px_var(--line)]" : "text-ink-2 hover:text-ink",
                )}
              >
                <Icon className="size-4 max-sm:hidden" aria-hidden /> {label}
              </button>
            );
          })}
        </div>
      </Section>

      <Section title="Account">
        <form className="flex items-end gap-2" onSubmit={saveName}>
          <Field
            className="grow"
            label="Name"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            required
            maxLength={80}
            autoComplete="name"
          />
          <Button
            type="submit"
            variant="soft"
            className="h-12"
            busy={busy}
            disabled={!fullName.trim() || fullName.trim() === name}
          >
            Save
          </Button>
        </form>
        <div>
          <p className="text-sm font-medium">Email</p>
          <p className="mt-1 break-all text-ink-2">{email}</p>
        </div>
        {hasPassword && <PasswordForm />}
      </Section>

      <Section title="Your data">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <p className="max-w-xs text-ink-2">
            Download every review, source and decision as one file.
          </p>
          <Button asChild variant="soft">
            <a href="/api/account/export" download>
              <Download className="size-4.5" aria-hidden /> Export
            </a>
          </Button>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <p className="max-w-xs text-ink-2">
            Delete your account and everything in it. This can’t be undone.
          </p>
          <Button variant="danger" onClick={() => setDeleting(true)}>
            Delete account
          </Button>
        </div>
      </Section>

      <DeleteDialog open={deleting} onOpenChange={setDeleting} hasPassword={hasPassword} />
    </main>
  );
}

function Section({
  id, title, children,
}: {
  id?: string;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section
      id={id}
      className="grid gap-x-10 gap-y-4 border-t border-line py-8 md:grid-cols-[11rem_minmax(0,1fr)]"
    >
      <h2 className="font-serif text-xl tracking-[-0.01em]">{title}</h2>
      <div className="min-w-0 space-y-6">{children}</div>
    </section>
  );
}

function Toggle({
  id, label, detail, checked, onChange,
}: {
  id: string;
  label: string;
  detail: string;
  checked: boolean;
  onChange: (on: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-6">
      <label htmlFor={id}>
        <span className="block font-medium">{label}</span>
        <span className="mt-0.5 block text-sm text-ink-2">{detail}</span>
      </label>
      <Switch id={id} checked={checked} onCheckedChange={onChange} />
    </div>
  );
}

function ClaudeKey({ initialHint, included }: { initialHint: string | null; included: boolean }) {
  const [hint, setHint] = useState(initialHint);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);

  const connect = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const result = await saveApiKey(input);
    setBusy(false);
    if (!result.ok) return void toast.error(result.error);
    setHint(result.data.hint);
    setInput("");
    toast.success("Claude is connected");
  };

  const remove = async () => {
    setBusy(true);
    const result = await removeApiKey();
    setBusy(false);
    if (!result.ok) return void toast.error(result.error);
    setHint(null);
    toast.success("Key removed");
  };

  const status = hint
    ? `Reviews run on your own Claude account, using the key ${hint}.`
    : included
      ? "Claude is included, so there’s nothing to set up. Add your own key if you’d rather use your own account."
      : "Spotcheck uses Claude to read your documents. Connect it with an API key from the Claude Console.";

  return (
    <>
      <div className="flex items-start gap-3.5">
        <ClaudeIcon className="mt-0.5 size-7 shrink-0" />
        <p className="text-ink-2">{status}</p>
      </div>
      {hint ? (
        <Button variant="soft" busy={busy} onClick={remove}>
          Remove key
        </Button>
      ) : (
        <form onSubmit={connect}>
          <Field
            label="API key"
            type="password"
            autoComplete="off"
            spellCheck={false}
            placeholder="sk-ant-"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            hint="Stored encrypted and only used for your reviews. We never show it again."
            trailing={
              <a
                href="https://platform.claude.com/settings/keys"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-0.5 text-sm font-medium text-clay-ink underline-offset-4 hover:underline"
              >
                Get a key <ArrowUpRight className="size-4" aria-hidden />
              </a>
            }
          />
          <Button type="submit" className="mt-4" busy={busy} disabled={!input.trim()}>
            Connect Claude
          </Button>
        </form>
      )}
    </>
  );
}

function PasswordForm() {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  if (!open) {
    return (
      <Button variant="soft" onClick={() => setOpen(true)}>
        Change password
      </Button>
    );
  }

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    setBusy(true);
    const { error } = await authClient.changePassword({
      currentPassword: String(data.get("current")),
      newPassword: String(data.get("next")),
      revokeOtherSessions: true,
    });
    setBusy(false);
    if (error) return void toast.error(error.message ?? "Your password couldn’t be changed.");
    setOpen(false);
    toast.success("Password changed. Other devices have been signed out.");
  };

  return (
    <form className="space-y-4" onSubmit={submit}>
      <Field
        label="Current password"
        name="current"
        type="password"
        autoComplete="current-password"
        required
      />
      <Field
        label="New password"
        name="next"
        type="password"
        autoComplete="new-password"
        required
        minLength={10}
        maxLength={128}
        hint="At least 10 characters."
      />
      <div className="flex gap-2">
        <Button type="submit" busy={busy}>
          Change password
        </Button>
        <Button variant="ghost" onClick={() => setOpen(false)}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

function DeleteDialog({
  open, onOpenChange, hasPassword,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  hasPassword: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const password = String(new FormData(e.currentTarget).get("password") ?? "");
    setBusy(true);
    const { error } = await authClient.deleteUser(hasPassword ? { password } : {});
    if (error) {
      setBusy(false);
      return void toast.error(error.message ?? "Sign in again, then try once more.");
    }
    router.push("/");
    router.refresh();
  };

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title="Delete your account?"
      description="Every review, source, receipt and shared link is removed straight away."
    >
      <form className="mt-5" onSubmit={submit}>
        {hasPassword && (
          <Field
            label="Your password"
            name="password"
            type="password"
            autoComplete="current-password"
            required
          />
        )}
        <div className="mt-6 flex justify-end gap-2">
          <Button variant="soft" onClick={() => onOpenChange(false)}>
            Keep my account
          </Button>
          <Button type="submit" variant="danger" busy={busy}>
            Delete everything
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
