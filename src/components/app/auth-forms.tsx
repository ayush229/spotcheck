"use client";
import { Eye, EyeOff } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { GitHubIcon, GoogleIcon } from "@/components/ui/brand-icons";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { authClient } from "@/lib/auth-client";

export interface Providers {
  google: boolean;
  github: boolean;
}

const link = "font-medium text-clay-ink underline-offset-4 hover:underline";

const MESSAGES: Record<string, string> = {
  INVALID_EMAIL_OR_PASSWORD: "That email and password don’t match. Try again or reset your password.",
  USER_ALREADY_EXISTS: "There’s already an account with that email. Sign in instead.",
  USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: "There’s already an account with that email. Sign in instead.",
  EMAIL_NOT_VERIFIED: "Confirm your email first. We’ve sent you a new link.",
  PASSWORD_TOO_SHORT: "Use at least 10 characters.",
  INVALID_EMAIL: "That email address doesn’t look right.",
  INVALID_TOKEN: "This link has expired. Ask for a new one.",
};

function explain(error: { code?: string; status: number; message?: string }) {
  if (error.status === 429) return "Too many attempts. Wait a minute, then try again.";
  return MESSAGES[error.code ?? ""] ?? error.message ?? "That didn’t work. Try again.";
}

function Social({ providers, next }: { providers: Providers; next: string }) {
  if (!providers.google && !providers.github) return null;
  const go = async (provider: "google" | "github") => {
    const { error } = await authClient.signIn.social({ provider, callbackURL: next });
    if (error) toast.error(explain(error));
  };
  return (
    <>
      <div className="grid gap-2">
        {providers.google && (
          <Button variant="glass" className="w-full" onClick={() => go("google")}>
            <GoogleIcon className="size-5" /> Continue with Google
          </Button>
        )}
        {providers.github && (
          <Button variant="glass" className="w-full" onClick={() => go("github")}>
            <GitHubIcon className="size-5" /> Continue with GitHub
          </Button>
        )}
      </div>
      <div className="my-5 flex items-center gap-3 text-sm text-ink-3">
        <span className="h-px grow bg-line" /> or use your email <span className="h-px grow bg-line" />
      </div>
    </>
  );
}

function PasswordField(props: React.ComponentProps<typeof Field>) {
  const [shown, setShown] = useState(false);
  const Icon = shown ? EyeOff : Eye;
  return (
    <div className="relative">
      <Field {...props} type={shown ? "text" : "password"} style={{ paddingRight: "3.25rem" }} />
      <button
        type="button"
        onClick={() => setShown(!shown)}
        aria-label={shown ? "Hide password" : "Show password"}
        className="absolute top-[1.65rem] right-0.5 grid size-11 place-items-center rounded-xl text-ink-2 hover:text-ink"
      >
        <Icon className="size-5" aria-hidden />
      </button>
    </div>
  );
}

export function SignInForm({
  providers, next, canReset,
}: {
  providers: Providers;
  next: string;
  canReset: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    setBusy(true);
    setError(undefined);
    const { error } = await authClient.signIn.email({
      email: String(data.get("email")),
      password: String(data.get("password")),
    });
    if (error) {
      setError(explain(error));
      setBusy(false);
      return;
    }
    router.push(next);
    router.refresh();
  };

  return (
    <>
      <h1 className="font-serif text-[2rem] leading-tight tracking-[-0.02em]">Welcome back</h1>
      <div className="mt-6">
        <Social providers={providers} next={next} />
        <form className="space-y-4" onSubmit={submit}>
          <Field label="Email" name="email" type="email" autoComplete="email" required autoFocus />
          <PasswordField
            label="Password"
            name="password"
            autoComplete="current-password"
            required
            error={error}
          />
          <Button type="submit" size="lg" className="w-full" busy={busy}>
            Sign in
          </Button>
        </form>
      </div>
      <div className="mt-5 flex flex-wrap justify-between gap-x-4 gap-y-2 text-ink-2">
        <span>
          New here?{" "}
          <Link className={link} href="/sign-up">
            Create an account
          </Link>
        </span>
        {canReset && (
          <Link className={link} href="/forgot-password">
            Forgot password?
          </Link>
        )}
      </div>
    </>
  );
}

export function SignUpForm({ providers }: { providers: Providers }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ field: "email" | "password"; text: string }>();
  const [sentTo, setSentTo] = useState<string>();

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const email = String(data.get("email"));
    setBusy(true);
    setError(undefined);
    const { data: result, error } = await authClient.signUp.email({
      name: String(data.get("name")).trim(),
      email,
      password: String(data.get("password")),
      callbackURL: "/app",
    });
    if (error) {
      setError({ field: error.code?.startsWith("PASSWORD") ? "password" : "email", text: explain(error) });
      setBusy(false);
      return;
    }
    if (!result.token) {
      setSentTo(email);
      return;
    }
    router.push("/app");
    router.refresh();
  };

  if (sentTo) {
    return (
      <>
        <h1 className="font-serif text-[2rem] leading-tight tracking-[-0.02em]">Check your inbox</h1>
        <p className="mt-3 text-ink-2">
          We’ve sent a link to <span className="font-medium text-ink">{sentTo}</span>. Open it to
          finish setting up your account.
        </p>
      </>
    );
  }

  return (
    <>
      <h1 className="font-serif text-[2rem] leading-tight tracking-[-0.02em]">Create your account</h1>
      <p className="mt-2 text-ink-2">There’s a finished review waiting inside, so you can see how it works.</p>
      <div className="mt-6">
        <Social providers={providers} next="/app" />
        <form className="space-y-4" onSubmit={submit}>
          <Field label="Name" name="name" autoComplete="name" required maxLength={80} autoFocus />
          <Field
            label="Work email"
            name="email"
            type="email"
            autoComplete="email"
            required
            error={error?.field === "email" ? error.text : undefined}
          />
          <PasswordField
            label="Password"
            name="password"
            autoComplete="new-password"
            required
            minLength={10}
            maxLength={128}
            hint="At least 10 characters."
            error={error?.field === "password" ? error.text : undefined}
          />
          <Button type="submit" size="lg" className="w-full" busy={busy}>
            Create account
          </Button>
        </form>
      </div>
      <p className="mt-5 text-ink-2">
        Already have one?{" "}
        <Link className={link} href="/sign-in">
          Sign in
        </Link>
      </p>
    </>
  );
}

export function ForgotForm() {
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const email = String(new FormData(e.currentTarget).get("email"));
    setBusy(true);
    const { error } = await authClient.requestPasswordReset({ email, redirectTo: "/reset-password" });
    setBusy(false);
    if (error) toast.error(explain(error));
    else setSent(true);
  };

  return (
    <>
      <h1 className="font-serif text-[2rem] leading-tight tracking-[-0.02em]">
        {sent ? "Check your inbox" : "Reset your password"}
      </h1>
      <p className="mt-2 text-ink-2">
        {sent
          ? "If that email has an account, a reset link is on its way. It works for an hour."
          : "Enter your email and we’ll send you a link."}
      </p>
      {!sent && (
        <form className="mt-6 space-y-4" onSubmit={submit}>
          <Field label="Email" name="email" type="email" autoComplete="email" required autoFocus />
          <Button type="submit" size="lg" className="w-full" busy={busy}>
            Send the link
          </Button>
        </form>
      )}
      <p className="mt-5">
        <Link className={link} href="/sign-in">
          Back to sign in
        </Link>
      </p>
    </>
  );
}

export function ResetForm({ token }: { token: string | null }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  if (!token) {
    return (
      <>
        <h1 className="font-serif text-[2rem] leading-tight tracking-[-0.02em]">This link has expired</h1>
        <p className="mt-2 text-ink-2">Reset links work once, for an hour.</p>
        <Button asChild className="mt-6">
          <Link href="/forgot-password">Send a new link</Link>
        </Button>
      </>
    );
  }

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const newPassword = String(new FormData(e.currentTarget).get("password"));
    setBusy(true);
    const { error } = await authClient.resetPassword({ newPassword, token });
    if (error) {
      setError(explain(error));
      setBusy(false);
      return;
    }
    toast.success("Password changed. Sign in with the new one.");
    router.push("/sign-in");
  };

  return (
    <>
      <h1 className="font-serif text-[2rem] leading-tight tracking-[-0.02em]">Choose a new password</h1>
      <form className="mt-6 space-y-4" onSubmit={submit}>
        <PasswordField
          label="New password"
          name="password"
          autoComplete="new-password"
          required
          minLength={10}
          maxLength={128}
          hint="At least 10 characters."
          error={error}
        />
        <Button type="submit" size="lg" className="w-full" busy={busy}>
          Change password
        </Button>
      </form>
    </>
  );
}
