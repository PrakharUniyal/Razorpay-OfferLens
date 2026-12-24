import { test } from "node:test";
import assert from "node:assert/strict";
import * as e from "../src/lib/offerEngine.ts";
import { OffersConfigService, baselineRule, decideOffer, holdoutBucket } from "../src/lib/offerConfig.ts";

const g = e.DEFAULT_GUARDRAILS;
const save = e.runExperiment("SAVE150");

test("same seed gives the same data; a new seed does not", () => {
  assert.deepEqual(e.generateCheckouts("SAVE150", 500, 7), e.generateCheckouts("SAVE150", 500, 7));
  assert.notDeepEqual(e.generateCheckouts("SAVE150", 500, 7), e.generateCheckouts("SAVE150", 500, 8));
});

test("generated checkouts stay in range and the split is exact and disjoint", () => {
  assert.equal(save.train.length, 20_000);
  assert.equal(save.validation.length, 20_000);
  const train = new Set(save.train);
  assert.ok(save.validation.every((r) => !train.has(r)));
  assert.ok([...save.train, ...save.validation].every((r) => r.cart_value >= 650 && r.cart_value <= 6800));
});

test("cost per extra order equals discount spent / incremental orders", () => {
  for (const c of Object.values(save.candidates)) {
    assert.ok(Math.abs(c.cost - c.discountSpent / c.incrementalOrders) < 1e-6);
    assert.ok(c.ciLow < c.cost && c.cost < c.ciHigh);
  }
});

test("SAVE150: only the rule that leaves out Category A passes at default limits", () => {
  assert.deepEqual(e.decide(save, g), { kind: "suggest", option: "new_cart_bc" });
  assert.ok(save.stop.ordersLostPer100 > g.maxLoss);
  assert.equal(e.checkGates(save.candidates.new, g).cost, false);
  assert.ok(save.candidates.new.cost > g.maxCost);
  assert.equal(e.checkGates(save.candidates.new_cart, g).pass, false, "cart value alone lets Category A in");
});

test("tightening the spend limit below the range removes the suggestion", () => {
  assert.equal(e.decide(save, { ...g, maxCost: 800 }).kind, "none_pass");
});

test("NOCOST-EMI is kept for everyone on profit and FESTIVE200 is locked for lack of data", () => {
  const emi = e.runExperiment("NOCOST-EMI");
  assert.equal(e.decide(emi, g).kind, "keep_all");
  assert.ok(emi.candidates.all.profitGainLow > 0);
  assert.equal(e.decide(e.runExperiment("FESTIVE200"), g).kind, "need_data");
});

const sale = (mode: e.SaleMode, guardrails = g) => e.simulateSale({
  experimentId: "SAVE150", segment: e.CANDIDATES.new_cart_bc, mode, guardrails,
  rateWithoutOffer: save.candidates.new_cart_bc.inside.rateControl, seed: save.seed,
});

test("normal sale runs to the end within limits", () => {
  const r = sale("normal");
  assert.equal(r.outcome, "within_limits");
  assert.equal(r.final.checkouts, e.SALE_SIZE);
});

test("bad sale stops at the first check over the limit, and a looser limit stops it later", () => {
  const r = sale("bad");
  assert.equal(r.outcome, "rolled_back");
  assert.equal(r.final.checkouts, 18_400);
  assert.equal(r.final.lost?.toFixed(1), "2.4");
  assert.ok(r.check.tripped);
  assert.ok(sale("bad", { ...g, maxLoss: 3.5 }).final.checkouts > 18_400);
});

test("stopping the offer is suggested only when nothing else fits", () => {
  assert.deepEqual(e.decide(save, { maxCost: 500, maxLoss: 5 }), { kind: "suggest", option: "stop" });
  assert.deepEqual(e.decide(save, { maxCost: 1200, maxLoss: 5 }), { kind: "suggest", option: "new_cart_bc" });
});

test("engine margins match the four store products", () => {
  for (const [c, price, margin] of [["A", 500, 100], ["A", 2000, 300], ["B", 1000, 500], ["C", 3000, 1100]] as const) {
    assert.ok(Math.abs(e.orderMargin(c, price) - margin) < 1e-9);
  }
});

test("coupon with no uplift has infinite cost, not a negative one", () => {
  const rows = e.generateCheckouts("SAVE150", 2000, 3).map((r) => ({ ...r, converted: !r.got_coupon || r.cart_value > 1500 }));
  assert.equal(e.costPerExtraOrder(e.armStats(rows, () => true), 150).cost, Infinity);
});

test("checkout decisions before and after approval", () => {
  const ananya = { isNew: true, phoneHash: e.hashPhone("9811122233") };
  const rohan = { isNew: false, phoneHash: e.hashPhone("9876543210") };
  for (const s of [ananya, rohan]) assert.ok(holdoutBucket(s.phoneHash) >= e.HOLDOUT_PERCENT);

  const socks = { value: 500, category: "A" as const };
  const runners = { value: 3000, category: "C" as const };
  const base = baselineRule("SAVE150");
  assert.equal(decideOffer(base, socks, rohan).amount, 150);
  assert.equal(decideOffer(base, socks, null).amount, 150);

  const live = OffersConfigService.cloneAndSwap(base, { status: "approved", segment: e.CANDIDATES.new_cart_bc, actor: "Dashboard" }, 1);
  assert.equal(live.version, 2);
  assert.equal(base.version, 1);
  assert.equal(decideOffer(live, runners, ananya).amount, 150);
  assert.equal(decideOffer(live, { value: 2000, category: "B" }, ananya).amount, 150);
  assert.equal(decideOffer(live, { value: 2000, category: "A" }, ananya).applied, false);
  assert.equal(decideOffer(live, { value: 4000, category: "A" }, ananya).applied, false);
  assert.equal(decideOffer(live, runners, rohan).applied, false);
  assert.equal(decideOffer(live, socks, ananya).applied, false);
  assert.equal(decideOffer(live, runners, null).applied, false);

  const heldBack = { isNew: false, phoneHash: "00000005" };
  assert.deepEqual([decideOffer(live, socks, heldBack).applied, decideOffer(live, socks, heldBack).bucket], [true, "holdout"]);
});

test("the main verdicts hold across many random runs, not just the default seed", () => {
  let suggested = 0, keptAll = 0;
  for (let s = 1; s <= 40; s++) {
    const v = e.decide(e.runExperiment("SAVE150", 40_000, s), g);
    if (v.kind === "suggest" && v.option === "new_cart_bc") suggested++;
    if (e.decide(e.runExperiment("NOCOST-EMI", 40_000, s), g).kind === "keep_all") keptAll++;
  }
  assert.ok(suggested >= 34, `suggested in ${suggested}/40`);
  assert.ok(keptAll >= 36, `kept for all in ${keptAll}/40`);
});
