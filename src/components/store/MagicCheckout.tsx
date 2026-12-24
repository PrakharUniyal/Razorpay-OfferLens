"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { PERSONAS, identifyShopper, type Product } from "@/lib/catalog";
import { inr } from "@/lib/format";
import { PUBLIC_CODE, PUBLIC_CODE_AMOUNT, decideOffer } from "@/lib/offerConfig";
import { logCheckout, useMounted, useSharedState } from "@/lib/sharedState";
import { ProductArt } from "./ProductArt";

const STEPS = ["Contact", "Address", "Payment"] as const;
const METHODS = [
  { id: "UPI", note: "Google Pay, PhonePe, Paytm" },
  { id: "Card", note: "Visa, Mastercard, RuPay" },
  { id: "Cash on delivery", note: "Pay when it arrives" },
];

interface Receipt {
  id: string;
  paid: number;
  discount: number;
  code: string | null;
  method: string;
}

export function MagicCheckout({ product, qty, size }: { product: Product; qty: number; size: string }) {
  const { rules, events } = useSharedState();
  const mounted = useMounted();
  const rule = rules.SAVE150;

  const [step, setStep] = useState(0);
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState({ name: "", line: "", city: "", pin: "" });
  const [method, setMethod] = useState(METHODS[0].id);
  const [codeOpen, setCodeOpen] = useState(false);
  const [codeInput, setCodeInput] = useState("");
  const [codeApplied, setCodeApplied] = useState(false);
  const [codeError, setCodeError] = useState("");
  const [receipt, setReceipt] = useState<Receipt | null>(null);

  const cartValue = product.price * qty;
  const shopper = useMemo(() => identifyShopper(phone, events.map((e) => e.phoneHash)), [phone, events]);
  const decision = decideOffer(rule, { value: cartValue, category: product.category }, shopper);

  const discount = codeApplied ? Math.min(PUBLIC_CODE_AMOUNT, cartValue) : decision.amount;
  const code = codeApplied ? PUBLIC_CODE : decision.applied ? decision.code : null;
  const total = cartValue - discount;
  const addressOk = Boolean(address.name.trim() && address.line.trim() && address.city.trim() && /^\d{6}$/.test(address.pin));

  function pickPhone(value: string) {
    const digits = value.replace(/\D/g, "").slice(0, 10);
    setPhone(digits);
    const persona = PERSONAS.find((p) => p.phone === digits);
    setAddress(persona ? { name: persona.name, ...persona.address } : { name: "", line: "", city: "", pin: "" });
  }

  function applyCode(e: React.FormEvent) {
    e.preventDefault();
    if (codeInput.trim().toUpperCase() === PUBLIC_CODE) {
      setCodeApplied(true);
      setCodeError("");
    } else {
      setCodeError("We don't recognise that code. Check the spelling and try again.");
    }
  }

  function pay() {
    if (!shopper) return;
    const id = logCheckout({
      shopper: shopper.label, phoneHash: shopper.phoneHash, isNew: shopper.isNew,
      product: product.name, qty, cartValue, discount, paid: total,
      source: codeApplied ? "code" : decision.applied ? "auto" : "none",
      code, bucket: decision.bucket, ruleVersion: rule.version, method,
    });
    setReceipt({ id, paid: total, discount, code, method });
  }

  const primary = "w-full rounded-md bg-navy px-5 py-3.5 font-semibold text-white hover:bg-[#123a61] disabled:cursor-not-allowed disabled:opacity-40";
  const field = "mt-1 w-full rounded-md border border-[#b9c4d0] px-3 py-2.5";

  return (
    <main className="min-h-[calc(100vh-3rem)] bg-[#e9edf2] sm:py-8">
      <div className="mx-auto max-w-md overflow-hidden bg-white sm:rounded-xl sm:shadow-lg">
        <header className="bg-navy px-5 py-4 text-white">
          <div className="flex items-center justify-between gap-3">
            <h1 className="text-lg font-bold">Stryde Athletics</h1>
            {!receipt && <Link href={`/store/product/${product.id}`} className="text-sm text-white/80 hover:text-white">Cancel</Link>}
          </div>
          <p className="mt-1 flex items-center gap-1.5 text-sm text-[#7fe0b0]">
            <Shield /> Razorpay Trusted Business
          </p>
        </header>

        {receipt ? (
          <ReceiptView receipt={receipt} product={product} qty={qty} />
        ) : (
          <>
            <ol className="grid grid-cols-3 gap-2 px-5 pt-4" aria-label="Checkout progress">
              {STEPS.map((s, i) => (
                <li key={s} aria-current={i === step ? "step" : undefined}>
                  <div className={`h-1 rounded-full ${i <= step ? "bg-good" : "bg-line"}`} />
                  <button type="button" disabled={i >= step} onClick={() => setStep(i)}
                    className={`mt-1.5 text-sm ${i === step ? "font-semibold" : "text-muted"} ${i < step ? "underline underline-offset-4" : ""}`}>{s}</button>
                </li>
              ))}
            </ol>

            <section className="mx-5 mt-5 border-b border-line pb-4" aria-label="Order summary">
              <h2 className="font-semibold">Order Summary</h2>
              <div className="mt-3 flex gap-3">
                <div className="flex w-16 shrink-0 items-center rounded-md p-1.5" style={{ background: product.tint }}>
                  <ProductArt id={product.id} className="w-full" />
                </div>
                <div className="min-w-0 flex-1 text-sm">
                  <p className="font-medium">{product.name}</p>
                  <p className="text-muted">{size}, quantity {qty}</p>
                </div>
                <p className="text-sm tabular-nums">{inr(cartValue)}</p>
              </div>
              <dl className="mt-3 space-y-1.5 text-sm">
                {mounted && discount > 0 && (
                  <div className="flex justify-between text-good">
                    <dt>Coupon {code}</dt><dd className="tabular-nums">−{inr(discount)}</dd>
                  </div>
                )}
                <div className="flex justify-between"><dt>Delivery</dt><dd>Free</dd></div>
                <div className="flex justify-between pt-1 text-base font-bold">
                  <dt>To pay</dt><dd className="tabular-nums" data-testid="to-pay">{mounted ? inr(total) : "…"}</dd>
                </div>
              </dl>
            </section>

            {mounted && (
              <section className="mx-5 mt-4" aria-label="Coupons and offers">
                {code ? (
                  <div className="flex items-center justify-between gap-3 rounded-lg bg-good-soft px-4 py-3 text-sm text-good" data-testid="coupon-applied">
                    <span><b>{code}</b> applied{codeApplied ? "" : " automatically"}. You save {inr(discount)}.</span>
                    {codeApplied && <button type="button" onClick={() => { setCodeApplied(false); setCodeInput(""); }} className="font-semibold underline underline-offset-4">Remove</button>}
                  </div>
                ) : null}
                {!codeApplied && (
                  <button type="button" onClick={() => setCodeOpen(!codeOpen)} aria-expanded={codeOpen}
                    className={code ? "mt-2 text-sm text-muted underline underline-offset-4" : "flex w-full items-center justify-between rounded-lg bg-good-soft px-4 py-3 text-sm font-semibold text-good"}>
                    {code ? "Use a different code" : <><span>Coupons and offers</span><span aria-hidden="true">{codeOpen ? "−" : "+"}</span></>}
                  </button>
                )}
                {codeOpen && !codeApplied && (
                  <form onSubmit={applyCode} className="mt-2">
                    <div className="flex gap-2">
                      <input aria-label="Coupon code" placeholder="Enter code" value={codeInput}
                        onChange={(e) => { setCodeInput(e.target.value); setCodeError(""); }}
                        className="min-w-0 flex-1 rounded-md border border-[#b9c4d0] px-3 py-2 uppercase placeholder:normal-case" />
                      <button type="submit" disabled={!codeInput.trim()} className="rounded-md border border-navy px-4 text-sm font-semibold disabled:opacity-40">Apply</button>
                    </div>
                    {codeError && <p role="alert" className="mt-1.5 text-sm text-bad">{codeError}</p>}
                  </form>
                )}
              </section>
            )}

            <div className="px-5 pb-5 pt-5">
              {step === 0 && (
                <form onSubmit={(e) => { e.preventDefault(); if (shopper) setStep(1); }}>
                  <label className="block text-sm font-semibold">
                    Phone number
                    <div className="mt-1 flex rounded-md border border-[#b9c4d0] font-normal focus-within:border-blue">
                      <span className="border-r border-line px-3 py-2.5 text-muted">+91</span>
                      <input inputMode="numeric" autoComplete="off" value={phone} onChange={(e) => pickPhone(e.target.value)}
                        placeholder="10-digit number" className="min-w-0 flex-1 rounded-r-md px-3 py-2.5 tabular-nums" />
                    </div>
                  </label>
                  <p className="mt-4 text-sm text-muted">Test shoppers</p>
                  <div className="mt-1.5 grid grid-cols-2 gap-2">
                    {PERSONAS.map((p) => (
                      <button key={p.phone} type="button" aria-pressed={phone === p.phone} onClick={() => pickPhone(p.phone)}
                        className={`rounded-lg border px-3 py-2 text-left text-sm ${phone === p.phone ? "border-blue bg-blue-soft" : "border-line hover:border-blue"}`}>
                        <span className="block font-semibold">{p.name}</span>
                        <span className="text-muted">{p.priorOrders ? `Repeat, ${p.priorOrders} orders` : "New, 0 orders"}</span>
                      </button>
                    ))}
                  </div>
                  <button type="submit" disabled={!shopper} className={`mt-5 ${primary}`}>Continue</button>
                </form>
              )}

              {step === 1 && (
                <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); if (addressOk) setStep(2); }}>
                  {shopper?.persona && <p className="text-sm text-good">Address filled in from Razorpay.</p>}
                  <label className="block text-sm font-medium">Full name
                    <input className={field} value={address.name} onChange={(e) => setAddress({ ...address, name: e.target.value })} /></label>
                  <label className="block text-sm font-medium">House number and street
                    <input className={field} value={address.line} onChange={(e) => setAddress({ ...address, line: e.target.value })} /></label>
                  <div className="grid grid-cols-2 gap-3">
                    <label className="block text-sm font-medium">City
                      <input className={field} value={address.city} onChange={(e) => setAddress({ ...address, city: e.target.value })} /></label>
                    <label className="block text-sm font-medium">PIN code
                      <input className={field} inputMode="numeric" value={address.pin} onChange={(e) => setAddress({ ...address, pin: e.target.value.replace(/\D/g, "").slice(0, 6) })} /></label>
                  </div>
                  <button type="submit" disabled={!addressOk} className={`!mt-5 ${primary}`}>Continue to payment</button>
                </form>
              )}

              {step === 2 && (
                <div>
                  <fieldset>
                    <legend className="text-sm font-semibold">Pay with</legend>
                    <div className="mt-2 divide-y divide-line rounded-lg border border-line">
                      {METHODS.map((m) => (
                        <label key={m.id} className="flex cursor-pointer items-center gap-3 px-4 py-3 text-sm">
                          <input type="radio" name="method" checked={method === m.id} onChange={() => setMethod(m.id)} className="size-4 accent-[#0a2540]" />
                          <span><span className="block font-medium">{m.id}</span><span className="text-muted">{m.note}</span></span>
                        </label>
                      ))}
                    </div>
                  </fieldset>
                  <button type="button" onClick={pay} className={`mt-5 ${primary}`} data-testid="pay">Pay {inr(total)}</button>
                </div>
              )}
              <p className="mt-4 text-center text-xs text-muted">Demo checkout. No real payment is taken.</p>
            </div>
          </>
        )}
      </div>
    </main>
  );
}

function ReceiptView({ receipt, product, qty }: { receipt: Receipt; product: Product; qty: number }) {
  const rows: [string, string][] = [
    ["Payment ID", receipt.id],
    ["Item", `${product.name} × ${qty}`],
    ["Paid with", receipt.method],
    ["Coupon", receipt.code ? `${receipt.code}, ${inr(receipt.discount)} off` : "None"],
  ];
  const cod = receipt.method === "Cash on delivery";
  return (
    <section className="px-5 py-8" data-testid="receipt">
      <div className="text-center">
        <svg viewBox="0 0 48 48" className="mx-auto size-14" aria-hidden="true">
          <circle cx="24" cy="24" r="24" fill="#0b7a4b" /><path d="M14 25l7 7 13-15" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        <h2 className="mt-4 text-xl font-bold">{cod ? "Order placed" : "Payment successful"}</h2>
        <p className="mt-1 text-3xl font-bold tabular-nums">{inr(receipt.paid)}</p>
        {cod && <p className="text-sm text-muted">To pay on delivery</p>}
      </div>
      <dl className="mt-6 divide-y divide-line border-y border-line text-sm">
        {rows.map(([k, v]) => (
          <div key={k} className="flex justify-between gap-6 py-2.5"><dt className="text-muted">{k}</dt><dd className="break-all text-right font-medium">{v}</dd></div>
        ))}
      </dl>
      <Link href="/store/products" className="mt-6 block rounded-md bg-navy px-5 py-3.5 text-center font-semibold text-white">Back to the store</Link>
      <a href="/dashboard#live" target="_blank" rel="noopener" className="mt-3 block text-center text-sm text-blue-ink underline-offset-4 hover:underline">See this order in the dashboard</a>
      <p className="mt-5 text-center text-xs text-muted">Demo receipt. No real payment was taken.</p>
    </section>
  );
}

function Shield() {
  return (
    <svg viewBox="0 0 16 16" className="size-4" aria-hidden="true">
      <path d="M8 1l6 2v5c0 3.5-2.5 6-6 7-3.500-1-6-3.500-6-7V3z" fill="#1fa968" /><path d="M5 8l2.200 2.200L11 6" fill="none" stroke="#fff" strokeWidth="1.600" />
    </svg>
  );
}
