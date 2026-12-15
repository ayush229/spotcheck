import { useId } from "react";
import { cn } from "@/lib/cn";

export const inputClass =
  "w-full rounded-2xl border border-line bg-[color-mix(in_oklab,var(--paper)_70%,transparent)] px-4 text-base text-ink outline-none transition-[border-color,box-shadow,background-color] duration-200 hover:border-line-strong focus:border-clay focus:bg-paper focus:shadow-[0_0_0_4px_color-mix(in_oklab,var(--clay)_16%,transparent)]";

export function Field({
  label, hint, error, trailing, className, ...props
}: React.ComponentProps<"input"> & { label: string; hint?: string; error?: string; trailing?: React.ReactNode }) {
  const id = useId();
  const message = error ?? hint;
  return (
    <div className={className}>
      <div className="mb-1.5 flex items-baseline justify-between gap-3">
        <label htmlFor={id} className="text-sm font-medium">{label}</label>
        {trailing}
      </div>
      <input
        id={id}
        className={cn(inputClass, "h-12", error && "border-bad")}
        aria-invalid={Boolean(error)}
        aria-describedby={message ? `${id}-m` : undefined}
        {...props}
      />
      {message && (
        <p id={`${id}-m`} className={cn("mt-1.5 text-sm", error ? "text-bad" : "text-ink-3")}>{message}</p>
      )}
    </div>
  );
}
