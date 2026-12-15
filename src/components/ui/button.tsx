import { Loader2 } from "lucide-react";
import { Slot } from "radix-ui";
import { cn } from "@/lib/cn";

const VARIANTS = {
  primary:
    "bg-button text-on-button shadow-[inset_0_1px_0_rgb(255_255_255/0.28),0_10px_24px_-10px_var(--button)] hover:bg-button-hover",
  glass: "glass text-ink hover:bg-(--glass-strong)",
  soft: "bg-fill text-ink hover:bg-fill-strong",
  ghost: "text-ink-2 hover:bg-fill hover:text-ink",
  danger: "bg-[color-mix(in_oklab,var(--bad)_12%,transparent)] text-bad hover:bg-[color-mix(in_oklab,var(--bad)_20%,transparent)]",
};
const SIZES = {
  sm: "h-9 gap-1.5 rounded-xl px-3 text-sm",
  md: "h-11 gap-2 rounded-2xl px-4 text-[0.95rem]",
  lg: "h-13 gap-2.5 rounded-2xl px-6 text-base",
  icon: "size-11 rounded-2xl",
};

export interface ButtonProps extends React.ComponentProps<"button"> {
  variant?: keyof typeof VARIANTS;
  size?: keyof typeof SIZES;
  asChild?: boolean;
  busy?: boolean;
}

export function Button({
  variant = "primary", size = "md", asChild, busy, className, children, disabled, type, ...props
}: ButtonProps) {
  const classes = cn(
    "inline-flex shrink-0 items-center justify-center whitespace-nowrap font-medium select-none transition-[background-color,color,transform,box-shadow] duration-200 ease-out active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50 [&_svg]:shrink-0",
    VARIANTS[variant],
    SIZES[size],
    className,
  );
  if (asChild) return <Slot.Root className={classes} {...props}>{children}</Slot.Root>;
  return (
    <button type={type ?? "button"} className={classes} disabled={disabled || busy} aria-busy={busy} {...props}>
      {busy && <Loader2 className="size-4 animate-spin" aria-hidden />}
      {children}
    </button>
  );
}
