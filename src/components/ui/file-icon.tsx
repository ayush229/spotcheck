import { cn } from "@/lib/cn";

const KINDS: Record<string, { color: string; label: string; name: string }> = {
  pdf: { color: "#D93831", label: "PDF", name: "PDF" },
  doc: { color: "#2B6CD4", label: "W", name: "Word" },
  sheet: { color: "#1E8E4E", label: "X", name: "Spreadsheet" },
  slides: { color: "#D65A2B", label: "P", name: "Slides" },
  image: { color: "#8A5CC7", label: "IMG", name: "Image" },
  mail: { color: "#3A7CA5", label: "@", name: "Email" },
  text: { color: "#7B6F61", label: "TXT", name: "Text" },
};

export function FileIcon({ kind, className }: { kind: string; className?: string }) {
  const { color, label, name } = KINDS[kind] ?? KINDS.text;
  return (
    <svg viewBox="0 0 32 40" className={cn("h-9 w-auto shrink-0", className)} role="img" aria-label={name}>
      <path
        d="M5 1.5h15.5L30.5 11.5V34A4.5 4.5 0 0 1 26 38.5H6A4.5 4.5 0 0 1 1.5 34V5A3.5 3.5 0 0 1 5 1.5Z"
        fill="var(--paper)"
        stroke="var(--line-strong)"
        strokeWidth="1.5"
      />
      <path d="M20.5 1.5V8a3.5 3.5 0 0 0 3.5 3.5h6.5" fill={color} fillOpacity="0.22" stroke={color} strokeOpacity="0.5" strokeWidth="1.5" strokeLinejoin="round" />
      <rect x="1.5" y="18.5" width={label.length > 1 ? 25 : 17} height="14" rx="3" fill={color} />
      <text
        x={1.5 + (label.length > 1 ? 12.5 : 8.5)}
        y="29"
        textAnchor="middle"
        fill="#fff"
        fontSize={label.length > 1 ? 9 : 11.5}
        fontWeight="700"
        fontFamily="var(--font-ui), sans-serif"
      >
        {label}
      </text>
    </svg>
  );
}
