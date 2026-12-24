**RAY OfferLens**

An interactive prototype demonstrating incrementality-driven offer and margin optimization inside **Razorpay's Agentic Dashboard**, powered by **Magic Checkout**.

It pairs two live-synced views in the same browser:

1. **Merchant Dashboard (`/dashboard`):** Where RAY evaluates unadvertised checkout offers against a 30% holdout group, recommends the optimal rule within merchant-set guardrails, and runs a post-approval rollback watchdog.
2. **Stryde Athletics Store (`/store/products`):** A live storefront with Magic Checkout that immediately reflects approved rules, rollbacks, and holdout behavior across browser tabs.

---

**Quick Start**

**bash**

```
npm install
npm run dev# Starts local server at http://localhost:3000
npm test# Runs simulation engine and checkout-rule unit tests
npm run build# Verifies production build
```

Use code with caution.

---

**How to Test the End-to-End Flow**

Open `/dashboard` and `/store/products` side by side in two tabs of the same browser:

1. **Step 1 - Set Guardrails:** Move either limit slider (`Max spend per extra order` or `Max orders lost per 100`). All candidate rules dynamically re-evaluate and the most optimal passing rule is highlighted.
2. **Step 2 - Approve Rule & Verify on Store:** Click **Approve Suggested Rule** on the dashboard (or approve directly from the **RAY on WhatsApp** card). Switch to the store tab and test checkout:
    - **Premium Leather Shoes (`₹3,000`, Category C):** **Ananya** (new shopper) unlocks `SAVE150` and pays **`₹2,850`**; **Rohan** (repeat shopper) pays full price (**`₹3,000`**).
    - **Canvas Sneakers (`₹2,000`, Category A):** Thin-margin items are excluded, so neither shopper gets `SAVE150`.
    - *Note:* Publicly advertised codes like `WELCOME150` continue working for all shoppers regardless of holdout rules.
3. **Step 3 - Live Sale Simulation & Auto-Rollback:** Run a **Normal Sale** to see the rule complete safely within limits, then run a **Bad Sale** to watch the circuit breaker catch an order drop mid-sale, automatically roll back the rule, and sync the rollback back to the store.
4. **Reset:** Click **Reset Demo** in the top bar at any time to clear approvals, limits, and store orders across all open tabs.

---

**What Is Simulated vs. Computed**

- **Shopper Behavior (Assumed):** Synthetic shopper cohorts and baseline conversion rates are defined in `EXPERIMENTS` inside `src/lib/offerEngine.ts`.
- **Metrics & Verdicts (Computed):** Every cost per extra order, confidence range, guardrail check, and recommendation is computed directly from simulated checkouts on a separate validation split not used to rank the rules.
- **Product Margins:** Tied to the four store items in `orderMargin` (`src/lib/offerEngine.ts`):
    - Everyday Socks (`₹500` price / `₹100` margin - **Category A**)
    - Canvas Sneakers (`₹2,000` price / `₹300` margin - **Category A**)
    - Structured Tote Bag (`₹1,000` price / `₹500` margin - **Category B**)
    - Premium Leather Shoes (`₹3,000` price / `₹1,100` margin - **Category C**)
- **Reproducible Seeds:** `DEFAULT_SEED = 126` was chosen to match the case write-up (across 200 seeds, RAY selects the same `SAVE150` rule in 186 runs and flags no passing rule in 14).
- **Live Sale & Circuit Breaker:** Step 3 samples up to `40,000` checkouts (`70%` on the approved rule, `30%` held back via deterministic phone-number hashing; `Ananya` and `Rohan` are pinned outside the random holdout for reliable testing). In a bad sale (`seed = 43`), conversion degrades 30% into the run, and a check every `2,300` checkouts triggers an automatic rollback at `18,400` checkouts (`99%` confidence that order loss exceeds the merchant's limit).
- **Scope Exclusions:** No real payment processing, backend database, live WhatsApp API, or Razorpay production keys are included; cross-tab state syncs locally via `localStorage`.

---

**Project Structure**

| **File / Directory** | **Responsibility** |
| --- | --- |
| **`src/lib/offerEngine.ts`** | Synthetic checkout generator, train/eval split, uplift math, guardrail checks, and auto-rollback circuit breaker |
| **`src/lib/offerConfig.ts`** | Cart-level checkout rule evaluation and `cloneAndSwap` offer logic |
| **`src/lib/sharedState.ts`** | Cross-tab state synchronization via `localStorage` |
| **`src/components/dashboard`** | Merchant Agentic Dashboard (`RAY Offers Lens`) and WhatsApp approval preview |
| **`src/components/store`** | Stryde Athletics storefront and Magic Checkout simulation |

Project Structure

**Export to Sheets**