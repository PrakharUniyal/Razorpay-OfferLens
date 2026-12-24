/**
 * OfferLens analytics engine.
 *
 * 1. Generates synthetic shopper checkouts from a stated behavioural model.
 * 2. Splits them 50/50 into a training half and an unseen validation half.
 * 3. Estimates coupon uplift per rule on the validation half and applies the gates.
 *
 * The behavioural model (EXPERIMENTS[x].truth) is an assumption. Everything after
 * that is estimated from the sampled checkouts, never read back from the model.
 */

export type ExperimentId = "SAVE150" | "NOCOST-EMI" | "FESTIVE200";
/** Products grouped by profit per item: A under ₹500, B ₹500 to ₹1,000, C over ₹1,000. */
export type Category = "A" | "B" | "C";
export type Device = "Mobile" | "Desktop";
export type Audience = "all" | "new" | "returning";

/** A rule: who gets the coupon automatically. minCart 0 means any cart. */
export interface Segment {
  audience: Audience;
  minCart: number;
  categories: Category[];
}

export interface ShopperCheckout {
  phone_hash: string;
  is_new_shopper: boolean;
  cart_value: number;
  category: Category;
  device: Device;
  got_coupon: boolean;
  converted: boolean;
}

interface Rates {
  base: number;
  withCoupon: number;
}

export interface Experiment {
  id: ExperimentId;
  name: string;
  short: string;
  discount: number;
  defaultBatch: number;
  /** Monthly sales this coupon touches, used to scale results to a month. */
  monthlyGmv: number;
  /** Smallest cart the offer is available on. */
  minCart: number;
  /** Assumed true conversion rates: new shoppers with carts >= 2000 in Category B or C, and everyone else. */
  truth: { target: Rates; rest: Rates };
}

export const CATEGORIES: Category[] = ["A", "B", "C"];
export const CATEGORY_NAMES: Record<Category, string> = {
  A: "Thin margin <₹500",
  B: "Mid margin ₹500–₹1,000",
  C: "High margin >₹1,000",
};
/**
 * Profit on an order before any offer, using the same margins as the four store products:
 * socks ₹100 on ₹500, sneakers ₹300 on ₹2,000, tote ₹500 on ₹1,000, leather shoes ₹1,100 on ₹3,000.
 */
export function orderMargin(category: Category, cartValue: number): number {
  if (category === "A") return cartValue * (cartValue < CART_THRESHOLD ? 100 / 500 : 300 / 2000);
  return cartValue * (category === "B" ? 500 / 1000 : 1100 / 3000);
}

/** Share of shoppers in each test who do not get the offer, chosen at random. */
export const HOLDOUT_PERCENT = 30;

export const CART_THRESHOLD = 2000;
export const MAX_BATCH = 40_000;
export const MIN_PER_ARM = 1000;
export const Z95 = 1.959964;
/** Two-sided 99%. */
export const Z99 = 2.575829;
/** One-sided 99%, used by the circuit breaker, which only looks for drops. */
export const Z99_ONE_SIDED = 2.326348;
export const DEFAULT_SEED = 126;

export const EXPERIMENTS: Record<ExperimentId, Experiment> = {
  SAVE150: {
    id: "SAVE150",
    name: "₹150 Checkout Off",
    short: "₹150 off",
    discount: 150,
    defaultBatch: 40_000,
    monthlyGmv: 10_00_00_000,
    minCart: 0,
    truth: {
      target: { base: 0.656, withCoupon: 0.789 },
      rest: { base: 0.776, withCoupon: 0.777 },
    },
  },
  "NOCOST-EMI": {
    id: "NOCOST-EMI",
    name: "No-Cost EMI",
    short: "No-Cost EMI",
    discount: 225,
    defaultBatch: 40_000,
    monthlyGmv: 1_50_00_000,
    minCart: 3000,
    truth: {
      target: { base: 0.35, withCoupon: 0.8 },
      rest: { base: 0.35, withCoupon: 0.8 },
    },
  },
  FESTIVE200: {
    id: "FESTIVE200",
    name: "₹200 Festive Sets",
    short: "₹200 off",
    discount: 200,
    defaultBatch: 1_600,
    monthlyGmv: 1_00_00_000,
    minCart: 0,
    truth: {
      target: { base: 0.64, withCoupon: 0.8 },
      rest: { base: 0.77, withCoupon: 0.772 },
    },
  },
};

export const EXPERIMENT_IDS = Object.keys(EXPERIMENTS) as ExperimentId[];

export type CandidateId = "all" | "new" | "cart" | "new_cart" | "new_cart_bc";

export const CANDIDATES: Record<CandidateId, Segment> = {
  all: { audience: "all", minCart: 0, categories: CATEGORIES },
  new: { audience: "new", minCart: 0, categories: CATEGORIES },
  cart: { audience: "all", minCart: CART_THRESHOLD, categories: CATEGORIES },
  new_cart: { audience: "new", minCart: CART_THRESHOLD, categories: CATEGORIES },
  new_cart_bc: { audience: "new", minCart: CART_THRESHOLD, categories: ["B", "C"] },
};

const CANDIDATE_IDS = Object.keys(CANDIDATES) as CandidateId[];

/** Rules worth testing. If the offer already needs a big cart, a cart-size rule changes nothing. */
export function candidateIds(e: Experiment): CandidateId[] {
  return e.minCart >= CART_THRESHOLD ? CANDIDATE_IDS.filter((id) => id !== "cart" && id !== "new_cart") : CANDIDATE_IDS;
}

/** Nobody gets the offer. */
export const STOP_SEGMENT: Segment = { audience: "all", minCart: 0, categories: [] };

export function isNobody(s: Segment): boolean {
  return s.categories.length === 0;
}

export function segmentMatches(
  s: Segment,
  shopper: { is_new_shopper: boolean; cart_value: number; category: Category },
): boolean {
  if (s.audience === "new" && !shopper.is_new_shopper) return false;
  if (s.audience === "returning" && shopper.is_new_shopper) return false;
  return shopper.cart_value >= s.minCart && s.categories.includes(shopper.category);
}

export function isEveryone(s: Segment): boolean {
  return s.audience === "all" && s.minCart <= 0 && s.categories.length === CATEGORIES.length;
}

export function describeSegment(s: Segment): string {
  if (isNobody(s)) return "Nobody";
  const who = { all: "All shoppers", new: "New shoppers", returning: "Repeat buyers" }[s.audience];
  const cart = s.minCart > 0 ? `, cart ≥ ₹${s.minCart.toLocaleString("en-IN")}` : "";
  const cats = s.categories.length < CATEGORIES.length ? `, Category ${s.categories.join(" & ")}` : "";
  return who + cart + cats;
}

/* ------------------------------------------------------------------ */
/* Random numbers and hashing                                          */
/* ------------------------------------------------------------------ */

/** mulberry32: small seeded generator, so a run can be reproduced exactly. */
export function createRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** FNV-1a with a final mix. Fine for a demo; production should use a keyed SHA-256. */
export function hashPhone(phone: string): string {
  let h = 0x811c9dc5;
  const input = `stryde:${phone}`;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  return (h >>> 0).toString(16).padStart(8, "0");
}

/* ------------------------------------------------------------------ */
/* Synthetic checkouts                                                 */
/* ------------------------------------------------------------------ */

const NEW_SHARE = 0.7;
const LARGE_CART_SHARE = 0.74;
const MOBILE_SHARE = 0.78;
const MOBILE_EFFECT = -0.005;
/** Balances the mobile effect so segment averages match the stated rates. */
const DESKTOP_EFFECT = (-MOBILE_EFFECT * MOBILE_SHARE) / (1 - MOBILE_SHARE);

type Shopper = Pick<ShopperCheckout, "is_new_shopper" | "cart_value" | "category" | "device">;

function drawShopper(rng: () => number, minCart: number): Shopper {
  const floor = Math.max(CART_THRESHOLD, minCart);
  const is_new_shopper = rng() < NEW_SHARE;
  const large = rng() < LARGE_CART_SHARE || minCart >= CART_THRESHOLD;
  const u = rng();
  const rawCart = large ? floor + (6800 - floor) * Math.pow(u, 1.95) : 650 + 1349 * Math.pow(u, 1.2);
  const cart_value = Math.floor(rawCart / 10) * 10;
  const c = rng();
  // Category C starts at ₹3,000. Several Category A items can still add up to a big cart.
  const category: Category =
    cart_value >= 3000 ? (c < 0.08 ? "A" : c < 0.25 ? "B" : "C")
    : large ? (c < 0.45 ? "A" : "B")
    : c < 0.6 ? "A" : "B";
  return { is_new_shopper, cart_value, category, device: rng() < MOBILE_SHARE ? "Mobile" : "Desktop" };
}

/** Assumed chance that this shopper orders. */
function orderChance(e: Experiment, s: Shopper, gotOffer: boolean): number {
  const rates = segmentMatches(CANDIDATES.new_cart_bc, s) ? e.truth.target : e.truth.rest;
  return (gotOffer ? rates.withCoupon : rates.base) + (s.device === "Mobile" ? MOBILE_EFFECT : DESKTOP_EFFECT);
}

function experimentRng(id: ExperimentId, seed: number) {
  return createRng(seed * 100_003 + EXPERIMENT_IDS.indexOf(id) * 7919);
}

export function generateCheckouts(
  experimentId: ExperimentId,
  batchSize: number,
  seed: number,
): ShopperCheckout[] {
  const experiment = EXPERIMENTS[experimentId];
  const rng = experimentRng(experimentId, seed);
  const n = Math.max(0, Math.min(MAX_BATCH, Math.floor(batchSize)));
  const out: ShopperCheckout[] = new Array(n);
  for (let i = 0; i < n; i++) {
    const shopper = drawShopper(rng, experiment.minCart);
    const got_coupon = rng() >= HOLDOUT_PERCENT / 100;
    const phone_hash = hashPhone(String(6_000_000_000 + Math.floor(rng() * 3_999_999_999)));
    out[i] = { ...shopper, phone_hash, got_coupon, converted: rng() < orderChance(experiment, shopper, got_coupon) };
  }
  return out;
}

/** Random, exact 50/50 split. */
export function splitTrainValidation(rows: ShopperCheckout[], seed: number) {
  const rng = createRng(seed ^ 0x5bd1e995);
  const shuffled = rows.slice();
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  const half = Math.floor(shuffled.length / 2);
  return { train: shuffled.slice(0, half), validation: shuffled.slice(half) };
}

/* ------------------------------------------------------------------ */
/* Statistics                                                          */
/* ------------------------------------------------------------------ */

/** Standard normal upper-tail probability (Abramowitz & Stegun 26.2.17). */
export function upperTail(z: number): number {
  if (z < 0) return 1 - upperTail(-z);
  const t = 1 / (1 + 0.2316419 * z);
  const poly =
    t * (0.31938153 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));
  return (Math.exp((-z * z) / 2) / Math.sqrt(2 * Math.PI)) * poly;
}

export interface ArmStats {
  n: number;
  nCoupon: number;
  nControl: number;
  ordersCoupon: number;
  ordersControl: number;
  rateCoupon: number;
  rateControl: number;
  /** rateCoupon - rateControl, as a fraction. */
  uplift: number;
  upliftVar: number;
}

export function armStats(rows: ShopperCheckout[], keep: (r: ShopperCheckout) => boolean): ArmStats {
  let nCoupon = 0, nControl = 0, ordersCoupon = 0, ordersControl = 0;
  for (const r of rows) {
    if (!keep(r)) continue;
    if (r.got_coupon) {
      nCoupon++;
      if (r.converted) ordersCoupon++;
    } else {
      nControl++;
      if (r.converted) ordersControl++;
    }
  }
  const rateCoupon = nCoupon ? ordersCoupon / nCoupon : 0;
  const rateControl = nControl ? ordersControl / nControl : 0;
  const upliftVar =
    nCoupon && nControl
      ? (rateCoupon * (1 - rateCoupon)) / nCoupon + (rateControl * (1 - rateControl)) / nControl
      : Infinity;
  return {
    n: nCoupon + nControl,
    nCoupon, nControl, ordersCoupon, ordersControl,
    rateCoupon, rateControl,
    uplift: rateCoupon - rateControl,
    upliftVar,
  };
}

export interface CostEstimate {
  discountSpent: number;
  incrementalOrders: number;
  /** discountSpent / incrementalOrders. Infinity when the coupon added no orders. */
  cost: number;
  ciLow: number;
  ciHigh: number;
}

/**
 * Cost per extra order with a 95% interval.
 *
 * cost = d * pT / (pT - pC) = d / (1 - r), where r = pC / pT. That is increasing in r,
 * so the standard log-ratio interval for r maps straight to an interval for cost.
 * If r could be 1 or more, "no extra orders" is plausible and the upper bound is infinite.
 */
export function costPerExtraOrder(a: ArmStats, discount: number): CostEstimate {
  const discountSpent = a.ordersCoupon * discount;
  const incrementalOrders = a.nControl ? a.ordersCoupon - a.ordersControl * (a.nCoupon / a.nControl) : 0;
  if (!a.ordersCoupon || !a.ordersControl) {
    return { discountSpent, incrementalOrders, cost: Infinity, ciLow: 0, ciHigh: Infinity };
  }
  const toCost = (r: number) => (r < 1 ? discount / (1 - r) : Infinity);
  const r = a.rateControl / a.rateCoupon;
  const se = Math.sqrt((1 - a.rateCoupon) / a.ordersCoupon + (1 - a.rateControl) / a.ordersControl);
  return {
    discountSpent,
    incrementalOrders,
    cost: toCost(r),
    ciLow: toCost(r * Math.exp(-Z95 * se)),
    ciHigh: toCost(r * Math.exp(Z95 * se)),
  };
}

export interface ProfitEstimate {
  /** Average profit per checkout (not per order), after paying for the offer. */
  profitWith: number;
  profitWithout: number;
  profitGain: number;
  /** Low end of the 95% range for the gain. */
  profitGainLow: number;
}

/** Counts every checkout, so orders lost without the offer show up as lost profit. */
export function profitPerCheckout(
  rows: ShopperCheckout[], keep: (r: ShopperCheckout) => boolean, discount: number,
): ProfitEstimate {
  const arm = { with: { n: 0, sum: 0, sq: 0 }, without: { n: 0, sum: 0, sq: 0 } };
  for (const r of rows) {
    if (!keep(r)) continue;
    const a = r.got_coupon ? arm.with : arm.without;
    const profit = r.converted ? orderMargin(r.category, r.cart_value) - (r.got_coupon ? discount : 0) : 0;
    a.n++;
    a.sum += profit;
    a.sq += profit * profit;
  }
  const mean = (a: { n: number; sum: number }) => (a.n ? a.sum / a.n : 0);
  const varOfMean = (a: { n: number; sum: number; sq: number }) =>
    a.n > 1 ? (a.sq / a.n - mean(a) ** 2) / (a.n - 1) : Infinity;
  const profitGain = mean(arm.with) - mean(arm.without);
  return {
    profitWith: mean(arm.with),
    profitWithout: mean(arm.without),
    profitGain,
    profitGainLow: profitGain - Z95 * Math.sqrt(varOfMean(arm.with) + varOfMean(arm.without)),
  };
}

/* ------------------------------------------------------------------ */
/* Rule evaluation                                                     */
/* ------------------------------------------------------------------ */

export interface RuleResult extends CostEstimate, ProfitEstimate {
  segment: Segment;
  inside: ArmStats;
  outside: ArmStats;
  /** Share of validation checkouts the rule covers. */
  share: number;
  /** Difference in uplift, inside vs outside, in standard errors. Null if nobody is outside. */
  separationZ: number | null;
  separationP: number | null;
  /** Orders lost per 100 checkouts, compared with giving everyone the coupon. */
  ordersLostPer100: number;
  /** Discount no longer spent each month, compared with giving everyone the coupon. */
  monthlySaving: number;
  /** Cost per extra order on the training half, used to rank rules. */
  trainCost: number;
}

export interface Analysis {
  experiment: Experiment;
  seed: number;
  batchSize: number;
  train: ShopperCheckout[];
  validation: ShopperCheckout[];
  overall: ArmStats;
  monthlyCheckouts: number;
  avgOrderValue: number;
  candidates: Record<CandidateId, RuleResult>;
  /** Turning the offer off for everyone. */
  stop: RuleResult;
}

/** Turns monthly sales into monthly checkouts, using the coupon arm (today's setup). */
function estimateMonthlyCheckouts(rows: ShopperCheckout[], monthlyGmv: number) {
  let checkouts = 0, orders = 0, sales = 0;
  for (const r of rows) {
    if (!r.got_coupon) continue;
    checkouts++;
    if (r.converted) {
      orders++;
      sales += r.cart_value;
    }
  }
  if (!orders) return { monthlyCheckouts: 0, avgOrderValue: 0 };
  return { monthlyCheckouts: monthlyGmv / (sales / checkouts), avgOrderValue: sales / orders };
}

type EvalContext = Pick<Analysis, "experiment" | "train" | "validation" | "monthlyCheckouts">;

export function evaluateRule(ctx: EvalContext, segment: Segment): RuleResult {
  const { discount } = ctx.experiment;
  const isIn = (r: ShopperCheckout) => segmentMatches(segment, r);
  const inside = armStats(ctx.validation, isIn);
  const outside = armStats(ctx.validation, (r) => !isIn(r));
  const total = inside.n + outside.n;
  const outsideShare = total ? outside.n / total : 0;

  let separationZ: number | null = null;
  if (inside.n && outside.n) {
    const se = Math.sqrt(inside.upliftVar + outside.upliftVar);
    separationZ = se > 0 && Number.isFinite(se) ? (inside.uplift - outside.uplift) / se : 0;
  }

  return {
    ...costPerExtraOrder(inside, discount),
    ...profitPerCheckout(ctx.validation, isIn, discount),
    segment,
    inside,
    outside,
    share: total ? inside.n / total : 0,
    separationZ,
    separationP: separationZ === null ? null : 2 * upperTail(Math.abs(separationZ)),
    ordersLostPer100: Math.max(0, outside.uplift * outsideShare * 100),
    monthlySaving: ctx.monthlyCheckouts * outsideShare * outside.rateCoupon * discount,
    trainCost: costPerExtraOrder(armStats(ctx.train, isIn), discount).cost,
  };
}

export function runExperiment(
  id: ExperimentId,
  batchSize: number = EXPERIMENTS[id].defaultBatch,
  seed: number = DEFAULT_SEED,
): Analysis {
  const experiment = EXPERIMENTS[id];
  const rows = generateCheckouts(id, batchSize, seed);
  const { train, validation } = splitTrainValidation(rows, seed);
  const scale = estimateMonthlyCheckouts(validation, experiment.monthlyGmv);
  const ctx: EvalContext = { experiment, train, validation, monthlyCheckouts: scale.monthlyCheckouts };
  const overall = armStats(validation, () => true);

  return {
    ...ctx,
    ...scale,
    seed,
    batchSize: rows.length,
    overall,
    candidates: {
      all: evaluateRule(ctx, CANDIDATES.all),
      new: evaluateRule(ctx, CANDIDATES.new),
      cart: evaluateRule(ctx, CANDIDATES.cart),
      new_cart: evaluateRule(ctx, CANDIDATES.new_cart),
      new_cart_bc: evaluateRule(ctx, CANDIDATES.new_cart_bc),
    },
    stop: evaluateRule(ctx, STOP_SEGMENT),
  };
}

/* ------------------------------------------------------------------ */
/* Gates and decision                                                  */
/* ------------------------------------------------------------------ */

export interface Guardrails {
  /** Most the merchant will spend per extra order, in rupees. */
  maxCost: number;
  /** Most orders the merchant will lose per 100 checkouts. */
  maxLoss: number;
}

export const DEFAULT_GUARDRAILS: Guardrails = { maxCost: 1200, maxLoss: 2 };

export interface GateCheck {
  sample: boolean;
  cost: boolean;
  /** Null when the rule covers everyone, so there is no "rest" to compare with. */
  separation: boolean | null;
  loss: boolean;
  /** 95% sure the offer adds profit per checkout. */
  profit: boolean;
  /** Every check that applies passed. */
  pass: boolean;
}

export function checkGates(r: RuleResult, g: Guardrails): GateCheck {
  if (isNobody(r.segment)) {
    // No offer means nothing is spent and nobody to measure, so only lost orders matter.
    const lossOk = r.ordersLostPer100 <= g.maxLoss;
    const enough = Math.min(r.outside.nCoupon, r.outside.nControl) >= MIN_PER_ARM;
    return { sample: enough, cost: true, separation: null, loss: lossOk, profit: true, pass: enough && lossOk };
  }
  const sample = Math.min(r.inside.nCoupon, r.inside.nControl) >= MIN_PER_ARM;
  const cost = r.ciHigh < g.maxCost;
  const separation = r.separationZ === null ? null : r.separationZ > Z99;
  const loss = r.ordersLostPer100 <= g.maxLoss;
  const profit = r.profitGainLow > 0;
  return { sample, cost, separation, loss, profit, pass: sample && cost && separation !== false && loss && profit };
}

/** The options shown to the merchant. */
export type OptionId = "all" | "stop" | "new" | "new_cart_bc";

export type Verdict =
  | { kind: "suggest"; option: Exclude<OptionId, "all"> }
  | { kind: "need_data"; perArm: number }
  /** Giving it to everyone is the cheapest option that passes, so nothing needs to change. */
  | { kind: "keep_all" }
  | { kind: "none_pass" };

export function optionResult(a: Analysis, id: OptionId): RuleResult {
  return id === "stop" ? a.stop : a.candidates[id];
}

/**
 * The most optimal option: lowest cost per extra order among those that pass every check.
 * Stopping the offer adds no orders, so it has no such cost. It is used only if nothing else passes.
 */
export function decide(a: Analysis, g: Guardrails): Verdict {
  const perArm = Math.min(a.overall.nCoupon, a.overall.nControl);
  if (perArm < MIN_PER_ARM) return { kind: "need_data", perArm };

  const passing = (["all", "new", "new_cart_bc"] as const)
    .filter((id) => checkGates(a.candidates[id], g).pass)
    .sort((x, y) => a.candidates[x].cost - a.candidates[y].cost);
  if (passing.length) return passing[0] === "all" ? { kind: "keep_all" } : { kind: "suggest", option: passing[0] };
  return checkGates(a.stop, g).pass ? { kind: "suggest", option: "stop" } : { kind: "none_pass" };
}

/* ------------------------------------------------------------------ */
/* Post-approval circuit breaker                                       */
/* ------------------------------------------------------------------ */

export interface BreakerResult {
  nHoldout: number;
  nLive: number;
  ordersHoldout: number;
  ordersLive: number;
  rateHoldout: number;
  rateLive: number;
  dropPoints: number;
  z: number;
  p: number;
  tripped: boolean;
}

/** One-sided two-proportion z-test: is the live 90% converting worse than the 10% holdout? */
export function circuitBreakerTest(
  nHoldout: number, ordersHoldout: number, nLive: number, ordersLive: number,
): BreakerResult {
  const rateHoldout = nHoldout ? ordersHoldout / nHoldout : 0;
  const rateLive = nLive ? ordersLive / nLive : 0;
  const total = nHoldout + nLive;
  const pooled = total ? (ordersHoldout + ordersLive) / total : 0;
  const se = nHoldout && nLive ? Math.sqrt(pooled * (1 - pooled) * (1 / nHoldout + 1 / nLive)) : 0;
  const z = se > 0 ? (rateHoldout - rateLive) / se : 0;
  return {
    nHoldout, nLive, ordersHoldout, ordersLive, rateHoldout, rateLive,
    dropPoints: (rateHoldout - rateLive) * 100,
    z,
    p: upperTail(z),
    tripped: z > Z99_ONE_SIDED,
  };
}

/* ------------------------------------------------------------------ */
/* Live sale after approval                                            */
/* ------------------------------------------------------------------ */

export const SALE_SIZE = 40_000;
/** The safety check runs each time this many more checkouts arrive. */
export const CHECK_EVERY = 2_300;
const FRAME_EVERY = 100;
/** In a bad sale, shoppers on the new rule start ordering less this far in, by this much. */
const INCIDENT_START = 0.3;
const INCIDENT_DROP = 0.069;
/** Offer checkouts needed before a live cost is steady enough to show. */
const MIN_COST_SAMPLE = 1_000;
/** Picked so the default bad sale rolls back at 18,400 checkouts. Other seeds stop at a nearby check. */
const SALE_SEED = 43;

export type SaleMode = "normal" | "bad";

export interface SaleFrame {
  checkouts: number;
  /** Orders lost per 100 checkouts, new rule vs the held-back group. Null until the first check. */
  lost: number | null;
  /** Null while there is too little data, or if the rule gives the offer to nobody. */
  cost: number | null;
}

export interface SaleResult {
  mode: SaleMode;
  frames: SaleFrame[];
  outcome: "within_limits" | "outside_limits" | "rolled_back";
  final: SaleFrame;
  /** The last safety check that ran. */
  check: BreakerResult;
}

/**
 * Simulates a sale one checkout at a time. 70% of shoppers get the approved rule and 30% stay on
 * the old setup, where everyone gets the offer. The rule is rolled back when a check finds that
 * orders lost are over the merchant's limit and the drop is 99% sure not to be chance.
 *
 * Nobody eligible goes without the offer during the sale, so the live cost per extra order uses the
 * order rate without it from the earlier test (rateWithoutOffer).
 */
export function simulateSale(opts: {
  experimentId: ExperimentId; segment: Segment; mode: SaleMode; guardrails: Guardrails;
  rateWithoutOffer: number; seed: number; saleSeed?: number;
}): SaleResult {
  const { segment, mode, guardrails: g, rateWithoutOffer } = opts;
  const experiment = EXPERIMENTS[opts.experimentId];
  const rng = createRng(opts.seed * 7_907 + (opts.saleSeed ?? SALE_SEED) * 104_729 + (mode === "bad" ? 1 : 0));
  const live = { n: 0, orders: 0, offerN: 0, offerOrders: 0 };
  const held = { n: 0, orders: 0 };
  const frames: SaleFrame[] = [{ checkouts: 0, lost: null, cost: null }];
  const runCheck = () => circuitBreakerTest(held.n, held.orders, live.n, live.orders);

  for (let i = 1; i <= SALE_SIZE; i++) {
    const shopper = drawShopper(rng, experiment.minCart);
    const isHeld = rng() < HOLDOUT_PERCENT / 100;
    const gotOffer = isHeld || segmentMatches(segment, shopper);
    const drop = mode === "bad" && !isHeld && i > SALE_SIZE * INCIDENT_START ? INCIDENT_DROP : 0;
    const ordered = rng() < orderChance(experiment, shopper, gotOffer) - drop;
    if (isHeld) {
      held.n++;
      if (ordered) held.orders++;
    } else {
      live.n++;
      if (ordered) live.orders++;
      if (gotOffer) {
        live.offerN++;
        if (ordered) live.offerOrders++;
      }
    }

    if (i % FRAME_EVERY === 0) {
      const lost = i >= CHECK_EVERY ? Math.max(0, (held.orders / held.n - live.orders / live.n) * 100) : null;
      const offerRate = live.offerN ? live.offerOrders / live.offerN : 0;
      const cost =
        live.offerN < MIN_COST_SAMPLE ? null
        : offerRate > rateWithoutOffer ? experiment.discount / (1 - rateWithoutOffer / offerRate)
        : Infinity;
      frames.push({ checkouts: i, lost, cost });
    }
    if (i % CHECK_EVERY === 0) {
      const check = runCheck();
      if (check.dropPoints > g.maxLoss && check.tripped) {
        return { mode, frames, outcome: "rolled_back", final: frames[frames.length - 1], check };
      }
    }
  }
  const final = frames[frames.length - 1];
  const within = (final.lost ?? 0) <= g.maxLoss && (final.cost ?? 0) <= g.maxCost;
  return { mode, frames, outcome: within ? "within_limits" : "outside_limits", final, check: runCheck() };
}
