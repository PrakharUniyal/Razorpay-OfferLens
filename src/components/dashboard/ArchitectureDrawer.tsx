"use client";
import { useEffect, useMemo, useRef } from "react";
import { MIN_PER_ARM, Z99, checkGates, describeSegment, type Analysis, type Guardrails, type RuleResult } from "@/lib/offerEngine";
import { OffersConfigService, decideOffer, type LiveRule } from "@/lib/offerConfig";
import { PERSONAS, identifyShopper } from "@/lib/catalog";
import { costRange, inr, pct } from "@/lib/format";
import { Check } from "./ui";

const BUDGET_MS = 15;

export function ArchitectureDrawer({ onClose, analysis, guardrails, candidate, rule }: {
  onClose: () => void; analysis: Analysis; guardrails: Guardrails; candidate: RuleResult; rule: LiveRule;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { ref.current?.showModal(); }, []);

  const trace = useMemo(() => {
    const shopper = identifyShopper(PERSONAS[1].phone, []);
    const cart = { value: 3000, category: "C" as const };
    const runs = 5000;
    const start = performance.now();
    let decision = decideOffer(rule, cart, shopper);
    for (let i = 1; i < runs; i++) decision = decideOffer(rule, cart, shopper);
    return { decision, ms: (performance.now() - start) / runs };
  }, [rule]);

  const gates = checkGates(candidate, guardrails);
  const { truth } = analysis.experiment;
  const nc = analysis.candidates.new_cart_bc;
  const h = "text-base font-semibold";

  return (
    <dialog ref={ref} onClose={onClose} onClick={(e) => { if (e.target === ref.current) ref.current?.close(); }}
      aria-label="System and architecture"
      className="fixed inset-y-0 left-auto right-0 m-0 h-dvh max-h-none w-full max-w-xl overflow-y-auto bg-white p-0 backdrop:bg-navy/40">
      <div className="space-y-8 p-6">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold">System and architecture</h2>
          <button onClick={() => ref.current?.close()} className="rounded-md border border-line px-3 py-1.5 text-sm font-semibold hover:border-blue">Close</button>
        </div>

        <section>
          <h3 className={h}>What happens at checkout</h3>
          <p className="mt-1 text-sm text-muted">Ananya buying Premium Leather Shoes for ₹3,000, under the live {rule.experimentId} rule. There is no AI in this path, so the same inputs always give the same answer.</p>
          <ol className="mt-3 divide-y divide-line rounded-lg border border-line text-sm">
            {trace.decision.steps.map((s, i) => (
              <li key={s.label} className="flex justify-between gap-4 px-4 py-2.5"><span className="font-medium">{i + 1}. {s.label}</span><span className="text-right text-muted">{s.detail}</span></li>
            ))}
          </ol>
          <p className="mt-2 text-sm tabular-nums" data-testid="latency">
            Measured here: <b>{trace.ms < 0.001 ? "under 0.001" : trace.ms.toFixed(4)} ms</b> per decision, averaged over 5,000 runs. The production target is under {BUDGET_MS} ms, including network and storage time that this demo does not have.
          </p>
        </section>

        <section>
          <h3 className={h}>Statistical checks</h3>
          <p className="mt-1 text-sm text-muted">{describeSegment(candidate.segment)}, on the unseen half.</p>
          <ul className="mt-3 space-y-2">
            <Check ok={gates.sample}>Sample size: {candidate.inside.nCoupon.toLocaleString("en-IN")} with the coupon and {candidate.inside.nControl.toLocaleString("en-IN")} without. Needs {MIN_PER_ARM.toLocaleString("en-IN")} each.</Check>
            <Check ok={gates.cost}>Cost: 95% range is {costRange(candidate.ciLow, candidate.ciHigh)}. The top must be under {inr(guardrails.maxCost)}.</Check>
            <Check ok={gates.separation}>Separation: {candidate.separationZ === null ? "does not apply, because the rule covers everyone." : `z = ${candidate.separationZ.toFixed(2)}. Needs more than ${Z99.toFixed(2)} (99%).`}</Check>
            <Check ok={gates.profit}>Profit: {inr(candidate.profitWith)} per checkout with the offer and {inr(candidate.profitWithout)} without. The gain must be above zero, 95% sure.</Check>
          </ul>
        </section>

        <section>
          <h3 className={h}>Does the engine find the right answer?</h3>
          <p className="mt-1 text-sm text-muted">The simulator has assumed order rates built in. RAY only sees the checkouts, so its estimates should land close but not match exactly.</p>
          <table className="mt-3 w-full text-right text-sm tabular-nums">
            <thead className="text-muted"><tr className="border-b border-line [&>th]:py-2 [&>th]:font-medium"><th className="text-left">Order rate</th><th>Built in</th><th>Estimated</th></tr></thead>
            <tbody className="[&>tr]:border-b [&>tr]:border-line [&_td]:py-2">
              {([
                ["New, ₹2,000+, Category B & C, without", truth.target.base, nc.inside.rateControl],
                ["New, ₹2,000+, Category B & C, with", truth.target.withCoupon, nc.inside.rateCoupon],
                ["Everyone else, without", truth.rest.base, nc.outside.rateControl],
                ["Everyone else, with", truth.rest.withCoupon, nc.outside.rateCoupon],
              ] as const).map(([k, a, b]) => <tr key={k}><td className="text-left">{k}</td><td>{pct(a)}</td><td>{pct(b)}</td></tr>)}
            </tbody>
          </table>
        </section>

        <section>
          <h3 className={h}>Config change</h3>
          <p className="mt-1 text-sm text-muted">What approving this rule sends. The live config is copied, changed, then swapped in as a new version, so undo is one step.</p>
          <pre className="mt-3 overflow-x-auto rounded-lg bg-navy p-4 text-xs leading-relaxed text-white" data-testid="payload">{JSON.stringify(OffersConfigService.payload(rule, candidate.segment), null, 2)}</pre>
        </section>
      </div>
    </dialog>
  );
}
