import { redirect } from "next/navigation";
import { findProduct } from "@/lib/catalog";

/** Supports /store/product?id=1 by sending it to /store/product/1. */
export default async function ProductQueryPage({ searchParams }: { searchParams: Promise<{ id?: string | string[] }> }) {
  const { id } = await searchParams;
  const product = findProduct(Array.isArray(id) ? id[0] : id);
  redirect(product ? `/store/product/${product.id}` : "/store/products");
}
