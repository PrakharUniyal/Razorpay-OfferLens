import { notFound } from "next/navigation";
import { findProduct } from "@/lib/catalog";
import { ProductDetail } from "@/components/store/ProductDetail";
import { StoreHeader } from "@/components/store/StoreHeader";

export default async function ProductPage({ params }: { params: Promise<{ id: string }> }) {
  const product = findProduct((await params).id);
  if (!product) notFound();
  return (
    <>
      <StoreHeader />
      <ProductDetail key={product.id} product={product} />
    </>
  );
}
