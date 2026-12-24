# AI Build Log: RAY OfferLens

**Author:** Prakhar Uniyal | **Track 01:** Recover and Grow with AI

## 1. Tools used and what they accelerated

**Tools:** Claude and Gemini, used for problem framing, stress-testing statistical assumptions, generating the synthetic shopper simulation (`src/lib/offerEngine.ts`), and building the dual-view Next.js/React prototype (`/dashboard` and `/store/products`, synced via `localStorage`).

**What AI accelerated**

- **Research:** Checked Razorpay's public documentation and scanned merchant pain points across e-commerce, lending, investments, insurance and travel.
- **Drafting:** The first OfferLens PRD and a working prototype were ready about 10 minutes after I locked the concept. A rebuild to my detailed UI spec took about 5 more. I then iterated to the final build.
- **Critique:** I had AI attack each concept the way a Razorpay reviewer would, before building it.
- **Statistics:** Holdout sizing, train/validation splits and circuit-breaker false-alarm thresholds.

## 2. Key decisions I made

**1. No chatbot and no autonomous discounting**
- *Risk:* An agent that invents or changes discounts on the fly during a sale.
- *My decision:* RAY never invents discounts or silently alters live pricing. It selects only from merchant-approved rules and needs explicit 1-click approval, via the Agentic Dashboard or WhatsApp, before any rule activates.

**2. Pivoted from payment routing to incrementality testing**
- *Earlier concept:* A checkout payment-method switcher and downtime banner agent.
- *My decision:* I had AI check the concept against Razorpay's public documentation. It showed that Razorpay already covers gateway routing and downtime banners, and that Agent Studio already has recovery agents. I moved to checkout offer incrementality: measuring cost per extra order against a 30% random holdout.

**3. Dropped the "leaked coupon" use case**
- *AI's draft:* Catch private codes that spread to coupon sites.
- *My decision:* I asked why stores wouldn't simply check for new customers. A basic eligibility check would solve it, so it didn't need AI.

**4. Went beyond "new customers only" with product margin tiers**
- *AI's draft:* Contrasted repeat and new buyers as the core insight, which basic e-commerce rules can already handle.
- *My decision:* Combined shopper type, cart minimum (₹2,000+) and SKU margin category (A: under ₹500, B: ₹500–₹1,000, C: over ₹1,000). In the simulation, a "new shoppers only" rule still costs ₹1,705 per extra order, because shoppers bundle thin-margin Category A items to reach ₹2,000. Excluding Category A brings the cost down to ₹886.

**5. Respected who funds the offer**
- *AI's draft:* Treated card offers and coupons as equally changeable.
- *My decision:* Banks often co-fund card offers, so a merchant can't change them alone. The agent acts only on offers the merchant funds and controls.

**6. Combined A/B testing with the model**
- *AI's draft:* Used the model as the answer to "why not just A/B test?"
- *My decision:* Offer both. The test shows whether a coupon worked, the model finds who it worked for, and a second test checks the change.

**7. Limited holdouts to unadvertised checkout offers**
- *AI's draft:* Applied the holdout broadly across promotions.
- *My decision:* Publicly advertised codes (`WELCOME150`) are never withheld, so shoppers don't miss a deal they were promised. Testing runs only on offers surfaced at checkout (`SAVE150`, `NOCOST-EMI`).

**8. Set a minimum sample size**
- *Risk:* Random noise in small segments can look like a pattern.
- *My decision:* Specified at least 1,000 checkouts per group before any segment rule, and a continuing holdout after approval to check that savings last.

**9. Separated evaluator controls and added a train/validation split**
- *AI's draft:* Mixed simulation triggers (`Re-run`, `Simulate Bad Run`) into the merchant UI, and scored rules on the same sample used to pick them.
- *My decision:* Split the engine into ranking and validation halves (`DEFAULT_SEED = 126`). Added a circuit breaker that checks every 2,300 checkouts against the 30% holdout. In the bad-run demo (`seed = 43`), it rolls back at 18,400 checkouts, when order loss breaches 2.0% at 99% confidence. The merchant flow is now three steps: Set Limits → Approve Rule → Live Sale Watchdog.

## 3. Where AI corrected me

- **Fast checkouts aren't proof.** I treated checkouts under 15 seconds as wasted discounts. AI pointed out that only shoppers who weren't shown the coupon can prove that.
- **My smallest merchants were too small.** I started at ₹50L a month. The sample-size maths didn't support it, so I moved to ₹5–15 Cr.
- **Unsupported claims.** I had uplift figures without sources and a goal to raise Razorpay's take rate. I cut both.

## 4. Honest limitations

- All shopper data and behaviour are synthetic. The simulation shows how the product works, not that real merchants would see these savings.
- An analyst who tested the same combination of details could match the model on a single coupon.
- Cross-tab state (Ananya and Rohan's checkout rules, and live rollbacks) runs locally via `localStorage`, with no production backend or live WhatsApp/Razorpay API keys.
- Real deployment would need Razorpay to expose a native holdout flag on checkout-surfaced offers, and to ingest lightweight SKU category and margin tags from merchant catalogues.
