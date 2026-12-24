import { CHECK_EVERY, HOLDOUT_PERCENT, SALE_SIZE, type Guardrails, type SaleMode, type SaleResult } from "@/lib/offerEngine";
import { cost, lakh } from "@/lib/format";
import { btn } from "./ui";

export interface SaleRun {
  result: SaleResult;
  /** Limits when the sale started. */
  guardrails: Guardrails;
  startedAt: number;
}

export function rollbackText(r: SaleResult, g: Guardrails): string {
  return `Rule automatically rolled back at ${r.final.checkouts.toLocaleString("en-IN")} checkouts — order drop (-${(r.final.lost ?? 0).toFixed(1)}%) breached your ${g.maxLoss.toFixed(1)}% limit`;
}

export function SaleStep({ run, frameIndex, running, approved, savedReason, guardrails, saving, onRun, onReset }: {
  run: SaleRun | null; frameIndex: number; running: boolean; approved: boolean;
  /** Why the rule was rolled back, if that happened before this page was opened. */
  savedReason: string | null;
  guardrails: Guardrails; saving: number; onRun: (m: SaleMode) => void; onReset: () => void;
}) {
  const unlocked = approved || run !== null || savedReason !== null;
  const g = run?.guardrails ?? guardrails;
  const frame = run?.result.frames[frameIndex] ?? { checkouts: 0, lost: null, cost: null };
  const percent = (frame.checkouts / SALE_SIZE) * 100;
  const done = run !== null && !running;
  const rolledBack = done && run.result.outcome === "rolled_back";
  const lossOver = frame.lost !== null && frame.lost > g.maxLoss;
  const costOver = frame.cost !== null && frame.cost > g.maxCost;

  return (
    <section id="step-3" aria-labelledby="step-3-title" className="scroll-mt-16 rounded-lg border border-line bg-white p-5" data-testid="step-3">
      <h2 id="step-3-title" className="text-lg font-semibold">Step 3: Watch the live sale</h2>
      {!unlocked ? (
        <p className="mt-2 text-sm text-muted">Approve a rule in Step 2 to unlock this.</p>
      ) : (
        <div className="unlock">
          <p className="mt-1 text-sm text-muted">
            {100 - HOLDOUT_PERCENT}% of shoppers get the new rule and {HOLDOUT_PERCENT}% are held back on the old setup. RAY compares them every {CHECK_EVERY.toLocaleString("en-IN")} checkouts.
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            <button className={btn.primary} disabled={!approved || running} onClick={() => onRun("normal")}>Run Normal Sale</button>
            <button className={btn.plain} disabled={!approved || running} onClick={() => onRun("bad")}>Run Bad Sale (Order Drop)</button>
            <button className={btn.plain} disabled={running || (!run && !savedReason)} onClick={onReset}>Reset</button>
          </div>

          <div className="mt-5 flex justify-between text-sm tabular-nums">
            <span>{frame.checkouts.toLocaleString("en-IN")} of {SALE_SIZE.toLocaleString("en-IN")} checkouts</span>
            <span className="font-semibold" data-testid="sale-percent">{Math.floor(percent)}%</span>
          </div>
          <div role="progressbar" aria-label="Sale progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.floor(percent)} className="mt-1.5 h-3 overflow-hidden rounded-full bg-[#e3e9f0]">
            <div className={`h-full rounded-full ${rolledBack || lossOver ? "bg-bad" : done ? "bg-good" : "bg-blue"}`} style={{ width: `${percent}%` }} />
          </div>

          <dl className="mt-5 grid gap-4 sm:grid-cols-2">
            <Metric label="Cost per Extra Order" value={frame.cost === null ? "–" : cost(frame.cost)} over={costOver}
              note={frame.cost === null && running ? "Collecting checkouts" : `Limit ${cost(g.maxCost)}`} testId="sale-cost" />
            <Metric label={`Orders Lost vs. ${HOLDOUT_PERCENT}% Holdout`} value={frame.lost === null ? "–" : `${frame.lost >= 0.05 ? "-" : ""}${frame.lost.toFixed(1)}%`} over={lossOver}
              note={frame.lost === null && running ? "Collecting checkouts" : lossOver && running ? `Over your ${g.maxLoss.toFixed(1)}% limit, checking` : `Limit ${g.maxLoss.toFixed(1)}%`} testId="sale-lost" />
          </dl>

          <div role="status">
            {done && run.result.outcome === "within_limits" && (
              <Banner className="bg-good-soft text-good">Congratulations! Sale completed safely within limits — {lakh(saving)}/month projected savings</Banner>
            )}
            {done && run.result.outcome === "outside_limits" && (
              <Banner className="bg-warn-soft text-warn">The sale finished, but outside your limits. The drop was not clear enough to roll back automatically, so check the rule before the next sale.</Banner>
            )}
            {rolledBack && <Banner className="bg-bad-soft text-bad">{rollbackText(run.result, g)}</Banner>}
            {!run && savedReason && <Banner className="bg-bad-soft text-bad">{savedReason}</Banner>}
          </div>
        </div>
      )}
    </section>
  );
}

function Banner({ className, children }: { className: string; children: React.ReactNode }) {
  return <p className={`unlock mt-5 rounded-lg p-4 font-semibold ${className}`} data-testid="sale-banner">{children}</p>;
}

function Metric({ label, value, note, over, testId }: { label: string; value: string; note: string; over: boolean; testId: string }) {
  return (
    <div className={`flex flex-col rounded-lg border p-4 ${over ? "border-bad bg-bad-soft" : "border-line"}`}>
      <dt className="text-sm text-muted">{label}</dt>
      <dd className={`text-3xl font-bold tabular-nums ${over ? "text-bad" : ""}`} data-testid={testId}>{value}</dd>
      <dd className="text-sm text-muted">{note}</dd>
    </div>
  );
}
