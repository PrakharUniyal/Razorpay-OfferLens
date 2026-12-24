import type { ReactNode } from "react";

export function Card({ id, title, aside, children }: { id?: string; title?: string; aside?: ReactNode; children: ReactNode }) {
  return (
    <section id={id} className="scroll-mt-16 rounded-lg border border-line bg-white p-5" aria-label={title}>
      {(title || aside) && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          {title && <h2 className="text-lg font-semibold">{title}</h2>}
          {aside}
        </div>
      )}
      {children}
    </section>
  );
}

export type Tone = "good" | "bad" | "warn" | "neutral";
const TONES: Record<Tone, string> = {
  good: "bg-good-soft text-good",
  bad: "bg-bad-soft text-bad",
  warn: "bg-warn-soft text-warn",
  neutral: "bg-canvas text-muted",
};

export function Status({ tone, children }: { tone: Tone; children: ReactNode }) {
  return <span className={`inline-block rounded px-2 py-0.5 text-sm font-medium ${TONES[tone]}`}>{children}</span>;
}

export function Check({ ok, children }: { ok: boolean | null; children: ReactNode }) {
  return (
    <li className="flex gap-2 text-sm">
      <span className={`w-4 shrink-0 font-bold ${ok === null ? "text-muted" : ok ? "text-good" : "text-bad"}`} aria-hidden="true">{ok === null ? "–" : ok ? "✓" : "✕"}</span>
      <span><span className="sr-only">{ok === null ? "Not applicable: " : ok ? "Pass: " : "Fail: "}</span>{children}</span>
    </li>
  );
}

export const btn = {
  primary: "rounded-md bg-blue-ink px-4 py-2 text-sm font-semibold text-white hover:bg-[#15539f] disabled:cursor-not-allowed disabled:bg-[#c5cfda] disabled:text-[#4a5a6b]",
  plain: "rounded-md border border-[#b9c4d0] bg-white px-4 py-2 text-sm font-semibold hover:border-blue disabled:cursor-not-allowed disabled:opacity-40",
};
