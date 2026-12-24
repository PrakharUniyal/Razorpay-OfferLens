import { CATEGORY_NAMES } from "@/lib/offerEngine";
import type { Product } from "@/lib/catalog";
import { inr } from "@/lib/format";

/** Dashed amber: a label for the demo, not something shoppers would see. */
export function CategoryTag({ product }: { product: Product }) {
  return (
    <span className="inline-block rounded border border-dashed border-[#c98a1b] bg-warn-soft px-2 py-1 text-xs font-medium text-warn">
      <span className="block">Category {product.category} ({CATEGORY_NAMES[product.category]})</span>
      <span className="block">Margin: {inr(product.margin)}</span>
    </span>
  );
}
