import {
  checkGates, describeSegment, isNobody, optionResult,
  type Analysis, type Guardrails, type OptionId, type RuleResult,
} from "@/lib/offerEngine";
import { cost, costRange, inr, lakh } from "@/lib/format";
import { Check, Status } from "./ui";

const OPTIONS: { id: OptionId; title: string; who: string }[] = [
  { id: "all", title: "Keep for all", who: "Every shopper gets the offer" },
  { id: "stop", title: "Stop coupon completely", who: "Nobody gets the offer" },
  { id: "new", title: "1-Detail Split", who: "New shoppers only" },
  { id: "new_cart_bc", title: "3-Detail Split", who: "New shoppers + ₹2,000+ cart + Category B & C only" },
];

function checks(r: RuleResult, g: Guardrails) {
  const c = checkGates(r, g);
  const loss = { ok: c.loss, text: `Loses ${r.ordersLostPer100.toFixed(1)} orders per 100, limit ${g.maxLoss.toFixed(1)}` };
  if (isNobody(r.segment)) return c.sample ? [loss] : [loss, { ok: false, text: "Needs 1,000 checkouts in each group" }];
  return [
    { ok: c.cost, text: `Likely cost ${costRange(r.ciLow, r.ciHigh)}, limit ${inr(g.maxCost)}` },
    loss,
    { ok: c.profit, text: `${r.profitGain >= 0 ? "Adds" : "Loses"} ${inr(Math.abs(r.profitGain))} profit per checkout${r.profitGain > 0 && !c.profit ? ", but could be zero" : ""}` },
    ...(c.separation === null ? [] : [{ ok: c.separation, text: c.separation ? "Responds more than other shoppers, 99% sure" : "Not clearly different from other shoppers" }]),
    ...(c.sample ? [] : [{ ok: false, text: "Needs 1,000 checkouts in each group" }]),
  ];
}

/** The four options. An edited rule takes the place of the last one. */
export function OptionCards({ analysis, guardrails: g, optimal, edited }: {
  analysis: Analysis; guardrails: Guardrails; optimal: OptionId | null; edited: RuleResult | null;
}) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {OPTIONS.map((o) => {
        const isEdit = o.id === "new_cart_bc" && edited !== null;
        const r = isEdit ? edited : optionResult(analysis, o.id);
        const best = !edited && optimal === o.id;
        const stop = isNobody(r.segment);
        return (
          <article key={o.id} data-testid={`option-${o.id}`} data-optimal={best}
            className={`flex flex-col rounded-lg border bg-white p-4 transition-colors ${best || isEdit ? "border-blue ring-1 ring-blue" : "border-line"}`}>
            <div className="min-h-7">
              {best
                ? <span className="inline-block rounded bg-blue-ink px-2 py-0.5 text-sm font-semibold text-white">Recommended / Most Optimal</span>
                : <Status tone={checkGates(r, g).pass ? "good" : "bad"}>{checkGates(r, g).pass ? "Within limits" : "Fails a check"}</Status>}
            </div>
            <h3 className="mt-2 font-semibold">{isEdit ? "Your edited rule" : o.title}</h3>
            <p className="mt-0.5 text-sm text-muted sm:min-h-10">{isEdit ? describeSegment(r.segment) : o.who}</p>
            <p className="mt-3 text-2xl font-bold tabular-nums">{stop ? r.ordersLostPer100.toFixed(1) : cost(r.cost)}</p>
            <p className="text-sm text-muted">{stop ? "lost orders/100" : "per extra order"}</p>
            <p className="mt-3 text-sm">Saves <b className="tabular-nums">{lakh(r.monthlySaving)}</b> a month</p>
            <ul className="mt-3 space-y-1.5 border-t border-line pt-3">
              {checks(r, g).map((c) => <Check key={c.text} ok={c.ok}>{c.text}</Check>)}
            </ul>
          </article>
        );
      })}
    </div>
  );
}
