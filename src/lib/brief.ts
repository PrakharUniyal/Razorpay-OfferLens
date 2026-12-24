import {
  CATEGORIES, MIN_PER_ARM, describeSegment, isEveryone, isNobody,
  type Analysis, type Experiment, type Guardrails, type RuleResult, type Segment, type Verdict,
} from "./offerEngine";
import { cost, costRange, inr, lakh, pct } from "./format";

export interface Brief {
  headline: string;
  lines: string[];
}

/** The rule in plain words, for example "new shoppers with carts of ₹2,000+ on Category B & C items". */
function audienceText(s: Segment): string {
  const who = { all: "shoppers", new: "new shoppers", returning: "repeat buyers" }[s.audience];
  const cart = s.minCart > 0 ? ` with carts of ${inr(s.minCart)}+` : "";
  const left = CATEGORIES.filter((c) => !s.categories.includes(c));
  const cats = left.length ? ` on Category ${s.categories.join(" & ")} items (excl. Category ${left.join(" & ")})` : "";
  return who + cart + cats;
}

export function ruleSentence(e: Experiment, s: Segment): string {
  if (isNobody(s)) return `Stop ${e.short} for everyone`;
  return isEveryone(s) ? `Give ${e.short} to everyone` : `Give ${e.short} only to ${audienceText(s)}`;
}

/** RAY's weekly message. The dashboard and the WhatsApp preview both use this text. */
export function buildBrief(a: Analysis, g: Guardrails, verdict: Verdict, rule: RuleResult, edited: boolean): Brief {
  const exp = a.experiment;
  const all = a.candidates.all;

  if (isNobody(rule.segment)) {
    return {
      headline: ruleSentence(exp, rule.segment),
      lines: [
        "No other option fits your limits.",
        `You would save about ${lakh(rule.monthlySaving)} a month and lose about ${rule.ordersLostPer100.toFixed(1)} orders per 100 checkouts.`,
      ],
    };
  }
  if (edited || verdict.kind === "suggest") {
    return {
      headline: (edited ? "Your edit: " : "") + ruleSentence(exp, rule.segment),
      lines: [
        Number.isFinite(rule.cost)
          ? `Each extra order costs ${cost(rule.cost)}, against ${cost(all.cost)} when everyone gets it.`
          : "The coupon brought in no measurable extra orders from this group.",
        ...(!edited && verdict.kind === "suggest" && verdict.option === "new_cart_bc" && a.candidates.new_cart.cost > rule.cost
          ? [`Adding Category A, your thin-margin items, would raise that to ${cost(a.candidates.new_cart.cost)}.`]
          : []),
        ...(isEveryone(rule.segment) ? [] : [
          `Everyone else orders ${pct(rule.outside.rateCoupon)} of the time with the coupon and ${pct(rule.outside.rateControl)} without it.`,
          `You would save about ${lakh(rule.monthlySaving)} a month and lose ${rule.ordersLostPer100 < 0.05 ? "almost no orders" : `about ${rule.ordersLostPer100.toFixed(1)} orders per 100 checkouts`}.`,
        ]),
      ],
    };
  }
  if (verdict.kind === "need_data") {
    return {
      headline: "Not enough checkouts to decide yet",
      lines: [
        `We have ${a.batchSize.toLocaleString("en-IN")} checkouts. Half are kept aside to test the answer, which leaves only ${verdict.perArm} in the smaller test group.`,
        `RAY needs at least ${MIN_PER_ARM.toLocaleString("en-IN")} in each group. Approval stays locked until then.`,
      ],
    };
  }
  if (verdict.kind === "keep_all") {
    const emi = exp.id === "NOCOST-EMI";
    return {
      headline: emi ? "Keep No-Cost EMI for all EMI-reliant shoppers" : `Keep ${exp.short} for everyone`,
      lines: [
        `${emi ? "These shoppers" : "Shoppers"} order ${pct(all.inside.rateCoupon)} of the time with it and ${pct(all.inside.rateControl)} without it.`,
        `After paying for the offer, you earn ${inr(all.profitWith)} per checkout, against ${inr(all.profitWithout)} without it.`,
        "No narrower rule does better, so there is no reason to restrict this offer.",
      ],
    };
  }
  return {
    headline: "No option fits your limits",
    lines: [
      `Some shoppers do respond more than others, but no option passes every check with a limit of ${inr(g.maxCost)} per extra order and ${g.maxLoss.toFixed(1)} orders lost per 100.`,
      `The closest is ${describeSegment(rule.segment).toLowerCase()} at ${cost(rule.cost)}, likely ${costRange(rule.ciLow, rule.ciHigh)}.`,
    ],
  };
}
