import type { Metadata } from "next";
import Link from "next/link";
import { PRODUCTS } from "@/lib/catalog";
import { inr } from "@/lib/format";
import { CategoryTag } from "@/components/store/CategoryTag";
import { ProductArt } from "@/components/store/ProductArt";
import { StoreHeader } from "@/components/store/StoreHeader";

export const metadata: Metadata = { title: "Stryde Athletics" };

export default function ProductsPage() {
  return (
    <>
      <StoreHeader />
      <main className="mx-auto max-w-6xl px-4 pb-20 pt-10">
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Shoes, socks and bags for every day</h1>
        <p className="mt-3 text-muted">Free delivery on every order. Easy 14-day returns.</p>
        <ul className="mt-10 grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
          {PRODUCTS.map((p) => (
            <li key={p.id}>
              <Link href={`/store/product/${p.id}`} className="group block" data-testid={`product-${p.id}`}>
                <div className="overflow-hidden rounded-lg p-5" style={{ background: p.tint }}>
                  <ProductArt id={p.id} className="w-full transition-transform duration-200 group-hover:scale-105" />
                </div>
                <p className="mt-4"><CategoryTag product={p} /></p>
                <p className="mt-2 text-sm text-muted">{p.kind}</p>
                <h2 className="mt-0.5 font-semibold group-hover:underline">{p.name}</h2>
                <p className="mt-1 tabular-nums">{inr(p.price)}</p>
              </Link>
            </li>
          ))}
        </ul>
      </main>
    </>
  );
}
