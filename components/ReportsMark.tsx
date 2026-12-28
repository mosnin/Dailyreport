import mark from "@/lib/reports-mark.json";

export function ReportsMark({ size = 32 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
    >
      <path d={mark.pages} fill="currentColor" />
      <path
        d={mark.pencil}
        stroke="var(--background, #000)"
        strokeWidth={1.8}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
