import { inr, time } from "@/lib/format";
import type { SharedState } from "@/lib/sharedState";
import { Card } from "./ui";

export function LiveStream({ state }: { state: SharedState }) {
  return (
    <Card id="live" title="Live checkouts from the store">
        <div className="max-h-80 overflow-auto">
          <table className="w-full min-w-[48rem] text-left text-sm" data-testid="events">
            <thead className="sticky top-0 bg-white text-muted"><tr className="border-b border-line [&>th]:py-2 [&>th]:pr-4 [&>th]:font-medium"><th>Time</th><th>Shopper</th><th>Item</th><th className="text-right">Cart</th><th className="text-right">Paid</th><th>Coupon</th><th>Group</th><th>Rule</th></tr></thead>
            <tbody>
              {state.events.map((e) => (
                <tr key={e.id} className="border-b border-line last:border-0 [&>td]:py-2 [&>td]:pr-4">
                  <td className="tabular-nums">{time(e.ts)}</td>
                  <td>{e.shopper}, {e.isNew ? "new" : "repeat"}</td>
                  <td>{e.product} × {e.qty}</td>
                  <td className="text-right tabular-nums">{inr(e.cartValue)}</td>
                  <td className="text-right font-medium tabular-nums">{inr(e.paid)}</td>
                  <td>{e.source === "none" ? "None" : e.source === "auto" ? `${e.code}, automatic` : `${e.code}, typed in`}</td>
                  <td>{e.bucket === "holdout" ? "Held back" : "Main"}</td>
                  <td>v{e.ruleVersion}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      {state.audit.length > 0 && (
        <div className="mt-5 border-t border-line pt-4">
          <h3 className="text-sm font-semibold">Rule changes</h3>
          <ul className="mt-2 max-h-48 space-y-1.5 overflow-auto text-sm">
            {state.audit.map((a) => <li key={a.id}><span className="tabular-nums text-muted">{time(a.ts)}</span> {a.experimentId}, {a.actor}: {a.text}</li>)}
          </ul>
        </div>
      )}
    </Card>
  );
}
