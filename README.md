# RAY OfferLens

A working demo with two live-synced views: the Stryde Athletics store with Magic Checkout, and the merchant dashboard where RAY suggests who should get a coupon.

```bash
npm install
npm run dev     # http://localhost:3000
npm test        # engine and checkout-rule tests
npm run build
```

## Try it

1. Open `/dashboard` and `/store/products` in two tabs of the same browser.
2. **Step 1:** move a slider. The options re-check themselves and the most optimal one is highlighted.
3. **Step 2:** click **Approve Suggested Rule**, or approve from the WhatsApp card.
4. In the store, buy Premium Leather Shoes (₹3,000). Ananya (new) pays ₹2,850 and Rohan (repeat) pays ₹3,000. Canvas Sneakers (₹2,000, Category A) get no coupon for either.
5. **Step 3:** run a normal sale, then a bad sale. The bad one rolls the rule back, and the store updates.
6. **Reset demo** in the top bar clears approvals, limits and store orders in every open tab.
7. `WELCOME150` works for everyone at checkout, whatever the rule.

## What is real and what is assumed

- **Assumed:** how shoppers behave. The conversion rates are set in `EXPERIMENTS` in `src/lib/offerEngine.ts`, and all shoppers are synthetic.
- **Computed:** every cost, range, check and verdict comes from the generated checkouts, on the half RAY did not use to rank rules.
- **Margins:** profit follows the four store products: ₹100 on ₹500 socks, ₹300 on ₹2,000 sneakers, ₹500 on a ₹1,000 tote and ₹1,100 on ₹3,000 shoes (`orderMargin` in the same file).
- **Default seed:** 126, chosen because its results sit close to the brief. Change `DEFAULT_SEED` to see normal variation. RAY picked the same SAVE150 rule in 186 of 200 seeds; in the other 14 no rule passed.
- **Live sale:** Step 3 samples up to 40,000 new checkouts, 70% on the new rule and 30% held back. In a bad sale, orders on the new rule start falling 30% of the way in. The rule rolls back when a check, run every 2,300 checkouts, finds the loss is over the limit and 99% sure to be real. The sale's seed (43) was picked so the default bad sale stops at 18,400.
- **Live cost per extra order:** it compares against the no-offer order rate from the earlier test, because held-back shoppers still get the offer.
- **Holdout:** after approval, 30% of phone numbers keep getting the coupon, chosen by hash. A made-up number can land in that group; Rohan and Ananya do not.
- **Not included:** payments, a backend, WhatsApp messages and Razorpay APIs. State lives in `localStorage`, so it syncs within one browser only.

## Where things are

| File | What it does |
|---|---|
| `src/lib/offerEngine.ts` | Simulation, split, uplift, checks, verdict, circuit breaker |
| `src/lib/offerConfig.ts` | Checkout decision and `cloneAndSwap` |
| `src/lib/sharedState.ts` | Cross-tab state |
| `src/components/store`, `src/components/dashboard` | The two views |
