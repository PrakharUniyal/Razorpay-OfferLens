/** Checkout-side rules: the deterministic decision made for each shopper, and config changes. */
import {
  CATEGORIES, EXPERIMENTS, HOLDOUT_PERCENT, describeSegment, isEveryone, segmentMatches,
  type Category, type ExperimentId, type Segment,
} from "./offerEngine.ts";

export type RuleStatus = "baseline" | "approved" | "rejected" | "rolled_back";
export type Actor = "Dashboard" | "WhatsApp" | "Circuit breaker" | "System";

export interface LiveRule {
  experimentId: ExperimentId;
  version: number;
  status: RuleStatus;
  /** Who gets the coupon automatically right now. */
  segment: Segment;
  updatedAt: number;
  updatedBy: Actor;
}

export const EVERYONE: Segment = { audience: "all", minCart: 0, categories: CATEGORIES };

export function baselineRule(experimentId: ExperimentId): LiveRule {
  return { experimentId, version: 1, status: "baseline", segment: EVERYONE, updatedAt: 0, updatedBy: "System" };
}

export interface RuleChange {
  status: RuleStatus;
  segment: Segment;
  actor: Actor;
}

export const OffersConfigService = {
  /** Copies the live config, applies the change to the copy, and returns it as the next version. */
  cloneAndSwap(current: LiveRule, change: RuleChange, now: number): LiveRule {
    const next = structuredClone(current);
    next.version = current.version + 1;
    next.status = change.status;
    next.segment = structuredClone(change.segment);
    next.updatedAt = now;
    next.updatedBy = change.actor;
    return next;
  },

  /** The request body for the same change, as shown in the architecture drawer. */
  payload(current: LiveRule, segment: Segment) {
    const exp = EXPERIMENTS[current.experimentId];
    return {
      method: "OffersConfigService.cloneAndSwap",
      offer_code: exp.id,
      expected_version: current.version,
      next_version: current.version + 1,
      discount: { type: exp.id === "NOCOST-EMI" ? "emi_interest_subsidy" : "flat", amount_paise: exp.discount * 100 },
      auto_apply: {
        audience: segment.audience,
        min_cart_paise: segment.minCart * 100,
        categories: segment.categories,
        description: describeSegment(segment),
      },
      holdout: { percent: isEveryone(segment) ? 0 : HOLDOUT_PERCENT, rule: "everyone" },
      public_codes: { WELCOME150: "unchanged" },
      on_ineligible: "show_nothing",
      rollback_to_version: current.version,
    };
  },
};

export interface DecisionStep {
  label: string;
  detail: string;
  ok: boolean;
}

export interface OfferDecision {
  applied: boolean;
  amount: number;
  code: ExperimentId;
  bucket: "live" | "holdout";
  steps: DecisionStep[];
}

export function holdoutBucket(phoneHash: string): number {
  return parseInt(phoneHash, 16) % 100;
}

/**
 * Decides whether the coupon applies. Same inputs always give the same answer.
 * shopper is null until a phone number is entered; then only an everyone-rule can apply.
 */
export function decideOffer(
  rule: LiveRule,
  cart: { value: number; category: Category },
  shopper: { isNew: boolean; phoneHash: string } | null,
): OfferDecision {
  const { discount } = EXPERIMENTS[rule.experimentId];
  const everyone = isEveryone(rule.segment);
  const bucket =
    !everyone && shopper && holdoutBucket(shopper.phoneHash) < HOLDOUT_PERCENT ? "holdout" : "live";
  const eligible =
    everyone ||
    bucket === "holdout" ||
    (shopper !== null &&
      segmentMatches(rule.segment, { is_new_shopper: shopper.isNew, cart_value: cart.value, category: cart.category }));

  return {
    applied: eligible,
    amount: eligible ? Math.min(discount, cart.value) : 0,
    code: rule.experimentId,
    bucket,
    steps: [
      { label: "Read live rule", detail: `v${rule.version}: ${describeSegment(rule.segment)}`, ok: true },
      {
        label: "Look up shopper",
        detail: shopper ? `${shopper.phoneHash} is ${shopper.isNew ? "new" : "a repeat buyer"}` : "No phone number yet",
        ok: shopper !== null,
      },
      {
        label: "Check holdout group",
        detail: everyone ? "Off, rule covers everyone" : bucket === "holdout" ? `In the ${HOLDOUT_PERCENT}% held back` : `In the live ${100 - HOLDOUT_PERCENT}%`,
        ok: true,
      },
      { label: "Match rule", detail: `Cart ₹${cart.value.toLocaleString("en-IN")}, Category ${cart.category}`, ok: eligible },
      { label: "Apply coupon", detail: eligible ? `₹${discount} off` : "None, shopper sees nothing", ok: eligible },
    ],
  };
}

export const PUBLIC_CODE = "WELCOME150";
export const PUBLIC_CODE_AMOUNT = 150;
