"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { Product } from "@/lib/catalog";
import { inr } from "@/lib/format";
import { CategoryTag } from "./CategoryTag";
import { ProductArt } from "./ProductArt";

export function ProductDetail({ product }: { product: Product }) {
  const router = useRouter();
  const [size, setSize] = useState(product.sizes[Math.floor(product.sizes.length / 2)]);
  const [qty, setQty] = useState(1);

  return (
    <main className="mx-auto grid max-w-6xl gap-10 px-4 pb-20 pt-8 md:grid-cols-2">
      <div className="flex items-center rounded-lg p-8" style={{ background: product.tint }}>
        <ProductArt id={product.id} className="w-full" />
      </div>
      <div>
        <div className="flex items-center gap-3"><span className="text-sm text-muted">{product.kind}</span><CategoryTag product={product} /></div>
        <h1 className="mt-1 text-3xl font-bold tracking-tight">{product.name}</h1>
        <p className="mt-3 text-2xl tabular-nums">{inr(product.price)}</p>
        <p className="mt-1 text-sm text-muted">Includes all taxes. Free delivery.</p>
        <p className="mt-5">{product.blurb}</p>
        <ul className="mt-3 list-disc space-y-1 pl-5 text-muted">
          {product.details.map((d) => <li key={d}>{d}</li>)}
        </ul>

        <fieldset className="mt-7">
          <legend className="text-sm font-semibold">Size</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {product.sizes.map((s) => (
              <button key={s} type="button" aria-pressed={s === size} onClick={() => setSize(s)}
                className={`rounded-md border px-4 py-2 text-sm font-medium ${s === size ? "border-navy bg-navy text-white" : "border-line hover:border-navy"}`}>
                {s}
              </button>
            ))}
          </div>
        </fieldset>

        <div className="mt-6">
          <p className="text-sm font-semibold" id="qty-label">Quantity</p>
          <div className="mt-2 inline-flex items-center rounded-md border border-line" role="group" aria-labelledby="qty-label">
            <button type="button" aria-label="Decrease quantity" disabled={qty <= 1} onClick={() => setQty(qty - 1)} className="px-4 py-2 disabled:opacity-30">−</button>
            <span className="w-8 text-center font-medium tabular-nums" aria-live="polite" data-testid="qty">{qty}</span>
            <button type="button" aria-label="Increase quantity" disabled={qty >= 5} onClick={() => setQty(qty + 1)} className="px-4 py-2 disabled:opacity-30">+</button>
          </div>
        </div>

        <div className="mt-8 flex items-baseline justify-between border-t border-line pt-5">
          <span className="font-medium">Cart total</span>
          <span className="text-xl font-bold tabular-nums" data-testid="cart-total">{inr(product.price * qty)}</span>
        </div>
        <button type="button"
          onClick={() => router.push(`/store/checkout?id=${product.id}&qty=${qty}&size=${encodeURIComponent(size)}`)}
          className="mt-4 w-full rounded-md bg-navy px-6 py-4 font-semibold text-white hover:bg-[#123a61]">
          Buy Now with Magic Checkout
        </button>
      </div>
    </main>
  );
}
