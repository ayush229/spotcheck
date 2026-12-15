"use client";
import { X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { Dialog as Primitive } from "radix-ui";
import { cn } from "@/lib/cn";
import { Button } from "./button";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  hideTitle?: boolean;
  /** A sheet rises from the bottom edge and suits long content on a phone. */
  sheet?: boolean;
  children: React.ReactNode;
}

export function Dialog({ open, onOpenChange, title, description, hideTitle, sheet, children }: Props) {
  return (
    <Primitive.Root open={open} onOpenChange={onOpenChange}>
      <AnimatePresence>
        {open && (
          <Primitive.Portal forceMount>
            <Primitive.Overlay forceMount asChild>
              <motion.div
                className="fixed inset-0 z-50 bg-[rgb(30_18_8/0.32)] dark:bg-[rgb(0_0_0/0.55)]"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
              />
            </Primitive.Overlay>
            <div
              className={cn(
                "pointer-events-none fixed inset-0 z-50 grid",
                sheet ? "items-end" : "place-items-center p-4",
              )}
            >
              <Primitive.Content
                forceMount
                asChild
                {...(description ? {} : { "aria-describedby": undefined })}
              >
                <motion.div
                  className={cn(
                    "glass-strong scrollbar-slim bg-[color-mix(in_oklab,var(--raise)_84%,transparent)] pointer-events-auto relative overflow-y-auto overscroll-contain outline-none",
                    sheet
                      ? "max-h-[86dvh] w-full rounded-t-[1.75rem] px-5 pt-6 pb-[max(1.5rem,env(safe-area-inset-bottom))]"
                      : "max-h-[88dvh] w-full max-w-md rounded-[1.75rem] p-6 sm:p-7",
                  )}
                  initial={sheet ? { y: "100%" } : { opacity: 0, scale: 0.94, y: 14 }}
                  animate={sheet ? { y: 0 } : { opacity: 1, scale: 1, y: 0 }}
                  exit={sheet ? { y: "100%" } : { opacity: 0, scale: 0.96, y: 8 }}
                >
                  <Primitive.Title className={hideTitle ? "sr-only" : "pr-10 font-serif text-2xl tracking-[-0.01em]"}>
                    {title}
                  </Primitive.Title>
                  {description && (
                    <Primitive.Description className="mt-2 text-ink-2">{description}</Primitive.Description>
                  )}
                  {children}
                  <Primitive.Close asChild>
                    <Button variant="ghost" size="icon" className="absolute top-3 right-3" aria-label="Close">
                      <X className="size-5" aria-hidden />
                    </Button>
                  </Primitive.Close>
                </motion.div>
              </Primitive.Content>
            </div>
          </Primitive.Portal>
        )}
      </AnimatePresence>
    </Primitive.Root>
  );
}
