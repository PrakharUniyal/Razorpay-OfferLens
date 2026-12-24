"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  CATEGORIES, CATEGORY_NAMES, checkGates, evaluateRule,
  type Analysis, type Audience, type Category, type Guardrails, type Segment,
} from "@/lib/offerEngine";
import { cost, costRange, inr } from "@/lib/format";
import { Slider } from "./Slider";
import { Status, btn } from "./ui";

export function RuleEditor({ analysis, guardrails, initial, edited, onUse, onRestore, onClose }: {
  analysis: Analysis; guardrails: Guardrails; initial: Segment; edited: boolean;
  onUse: (s: Segment) => void; onRestore: () => void; onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [value, setValue] = useState(initial);
  useEffect(() => { ref.current?.showModal(); }, []);

  const result = useMemo(() => evaluateRule(analysis, value), [analysis, value]);
  const pass = checkGates(result, guardrails).pass;
  const toggle = (c: Category) =>
    setValue({ ...value, categories: CATEGORIES.filter((x) => (x === c ? !value.categories.includes(x) : value.categories.includes(x))) });
  const finish = (action: () => void) => { action(); ref.current?.close(); };

  return (
    <dialog ref={ref} onClose={onClose} onClick={(e) => { if (e.target === ref.current) ref.current?.close(); }}
      aria-labelledby="edit-title" className="m-auto w-[calc(100%-2rem)] max-w-xl rounded-xl bg-white p-0 text-ink backdrop:bg-navy/40">
      <div className="p-6">
        <h2 id="edit-title" className="text-xl font-bold">Edit rule</h2>
        <div className="mt-5 grid gap-6 sm:grid-cols-2">
          <label className="text-sm">Shopper type
            <select value={value.audience} onChange={(e) => setValue({ ...value, audience: e.target.value as Audience })} className="mt-1 block w-full rounded-md border border-[#b9c4d0] bg-white px-3 py-2">
              <option value="all">All shoppers</option><option value="new">New shoppers</option><option value="returning">Repeat buyers</option>
            </select>
          </label>
          <Slider label="Minimum cart value" value={value.minCart} display={value.minCart ? inr(value.minCart) : "Any"} min={0} max={5000} step={250} ends={["Any", "₹5,000"]} onChange={(minCart) => setValue({ ...value, minCart })} />
        </div>
        <fieldset className="mt-5 text-sm">
          <legend>Product categories</legend>
          <div className="mt-2 space-y-2">
            {CATEGORIES.map((c) => {
              const on = value.categories.includes(c);
              return (
                <label key={c} className="flex cursor-pointer items-center gap-2">
                  <input type="checkbox" checked={on} disabled={on && value.categories.length === 1} onChange={() => toggle(c)} className="size-4 accent-blue" />
                  Category {c} ({CATEGORY_NAMES[c]})
                </label>
              );
            })}
          </div>
        </fieldset>

        <div className="mt-5 rounded-lg bg-canvas p-4 text-sm" aria-live="polite" data-testid="edit-result">
          <div className="flex items-center justify-between gap-3">
            <p className="text-lg font-bold tabular-nums">{cost(result.cost)}{Number.isFinite(result.cost) && <span className="text-sm font-normal text-muted"> per extra order</span>}</p>
            <Status tone={pass ? "good" : "bad"}>{pass ? "Within limits" : "Fails a check"}</Status>
          </div>
          <p className="mt-1 text-muted">Likely {costRange(result.ciLow, result.ciHigh)}. Loses {result.ordersLostPer100.toFixed(1)} orders per 100.</p>
        </div>

        <div className="mt-6 flex flex-wrap gap-3">
          <button className={btn.primary} onClick={() => finish(() => onUse(value))}>Use this rule</button>
          <button className={btn.plain} onClick={() => ref.current?.close()}>Cancel</button>
          {edited && <button className={btn.plain} onClick={() => finish(onRestore)}>Go back to RAY&apos;s rule</button>}
        </div>
      </div>
    </dialog>
  );
}
