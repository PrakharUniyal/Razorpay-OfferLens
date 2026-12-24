"use client";
import { useState } from "react";
import { candidateIds, describeSegment, type Analysis, type RuleResult } from "@/lib/offerEngine";
import { cost, costRange, inr, pct } from "@/lib/format";

/** Cost per extra order with its 95% range for each rule, against the merchant's limit. */
export function Evidence({ analysis, maxCost, edited }: { analysis: Analysis; maxCost: number; edited: RuleResult | null }) {
  const [hover, setHover] = useState<number | null>(null);
  const rows = candidateIds(analysis.experiment).map((id) => analysis.candidates[id]);
  if (edited) rows.push(edited);
  const max = 4000;
  const x = (v: number) => (Math.min(Math.max(v, 0), max) / max) * 100;
  const active = hover === null ? null : rows[hover];

  return (
    <details id="evidence" className="scroll-mt-16 rounded-lg border border-line bg-white p-5">
      <summary className="text-lg font-semibold">Evidence: cost per extra order, by rule</summary>
      <p className="mb-5 mt-2 text-sm text-muted">
        Measured on {analysis.validation.length.toLocaleString("en-IN")} simulated checkouts RAY did not see while choosing a rule. Bars show the 95% range.
      </p>
      <div className="relative">
        <div className="space-y-1">
          {rows.map((r, i) => {
            const open = r.ciHigh > max;
            const known = Number.isFinite(r.cost);
            return (
              <div key={i} tabIndex={0} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)} onFocus={() => setHover(i)} onBlur={() => setHover(null)}
                className="grid grid-cols-[8.5rem_1fr_7rem] items-center gap-3 rounded py-2 hover:bg-canvas sm:grid-cols-[14rem_1fr_7.5rem]"
                aria-label={`${describeSegment(r.segment)}: ${cost(r.cost)}, range ${costRange(r.ciLow, r.ciHigh)}`}>
                <span className="text-sm">{describeSegment(r.segment)}</span>
                <div className="relative min-h-6 self-stretch">
                  <div className="absolute inset-x-0 top-1/2 h-px bg-line" />
                  <div className="absolute top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-[#9cc6f6]"
                    style={{ left: `${x(r.ciLow)}%`, width: `${Math.max(0, x(r.ciHigh) - x(r.ciLow))}%`, ...(open ? { borderTopRightRadius: 0, borderBottomRightRadius: 0 } : {}) }} />
                  {known && r.cost <= max && <div className="absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-blue-ink ring-2 ring-white" style={{ left: `${x(r.cost)}%` }} />}
                  <div className="absolute -inset-y-3 w-0.5 -translate-x-1/2 bg-ink" style={{ left: `${x(maxCost)}%` }} />
                </div>
                <span className="text-right text-sm font-semibold tabular-nums">{cost(r.cost)}</span>
              </div>
            );
          })}
        </div>
        <div className="grid grid-cols-[8.5rem_1fr_7rem] gap-3 pt-3 text-xs text-muted sm:grid-cols-[14rem_1fr_7.5rem]">
          <span />
          <div className="relative h-9">
            {[0, 1000, 2000, 3000, 4000].map((t) => <span key={t} className="absolute top-4 -translate-x-1/2 tabular-nums" style={{ left: `${x(t)}%` }}>{inr(t)}{t === max ? "+" : ""}</span>)}
            <span className="absolute -top-1 -translate-x-1/2 whitespace-nowrap font-medium text-ink" style={{ left: `${x(maxCost)}%` }}>Your limit {inr(maxCost)}</span>
          </div>
          <span />
        </div>
      </div>
      <p className="min-h-10 text-sm" aria-live="polite">
        {active
          ? <><b>{describeSegment(active.segment)}</b>: {Number.isFinite(active.cost) ? `${cost(active.cost)} per extra order` : "no measurable extra orders"}, likely {costRange(active.ciLow, active.ciHigh)}.</>
          : <span className="text-muted">Point at a row for its range.</span>}
      </p>

      <details className="mt-1 border-t border-line pt-3">
        <summary className="text-sm font-semibold">Full numbers</summary>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[62rem] text-right text-sm tabular-nums">
            <thead className="text-muted">
              <tr className="border-b border-line [&>th]:px-2 [&>th]:py-2 [&>th]:font-medium">
                <th className="!pl-0 text-left">Rule</th><th>Checkouts, with / without</th><th>Order rate with</th><th>Without</th><th>Extra orders</th><th>Discount spent</th><th>Cost per extra order</th><th>Same, training half</th><th>Profit gain per checkout</th><th>Difference vs rest (z)</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={i} className="border-b border-line last:border-0 [&>td]:px-2 [&>td]:py-2">
                  <td className="!pl-0 text-left">{describeSegment(r.segment)}{edited && i === rows.length - 1 ? " (edited)" : ""}</td>
                  <td>{r.inside.nCoupon.toLocaleString("en-IN")} / {r.inside.nControl.toLocaleString("en-IN")}</td>
                  <td>{pct(r.inside.rateCoupon)}</td><td>{pct(r.inside.rateControl)}</td>
                  <td>{Math.round(r.incrementalOrders).toLocaleString("en-IN")}</td><td>{inr(r.discountSpent)}</td>
                  <td>{cost(r.cost)}</td><td>{cost(r.trainCost)}</td><td>{r.profitGain < 0 ? "−" : ""}{inr(Math.abs(r.profitGain))}</td>
                  <td>{r.separationZ === null ? "–" : r.separationZ.toFixed(1)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-2 text-sm text-muted">A rule needs a z of 2.58 or more to be 99% sure it responds differently from everyone else.</p>
      </details>
    </details>
  );
}
