"use client";
import { Switch as Primitive } from "radix-ui";

export function Switch(props: React.ComponentProps<typeof Primitive.Root>) {
  return (
    <Primitive.Root
      className="relative h-7 w-12 shrink-0 rounded-full border border-line-strong bg-fill-strong transition-colors duration-300 data-[state=checked]:border-transparent data-[state=checked]:bg-button disabled:opacity-50"
      {...props}
    >
      <Primitive.Thumb className="block size-5 translate-x-[3px] rounded-full bg-white shadow-[0_1px_4px_rgb(0_0_0/0.3)] transition-transform duration-300 ease-out-quint data-[state=checked]:translate-x-[23px]" />
    </Primitive.Root>
  );
}
