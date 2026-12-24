import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { clampQty, findProduct } from "@/lib/catalog";
import { MagicCheckout } from "@/components/store/MagicCheckout";

export const metadata: Metadata = { title: "Checkout | Stryde Athletics" };

export default async function CheckoutPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const q = await searchParams;
  const one = (k: string) => (Array.isArray(q[k]) ? q[k]?.[0] : (q[k] as string | undefined));
  const product = findProduct(one("id"));
  if (!product) redirect("/store/products");
  const size = one("size");
  return <MagicCheckout product={product} qty={clampQty(one("qty"))} size={size && product.sizes.includes(size) ? size : product.sizes[0]} />;
}
