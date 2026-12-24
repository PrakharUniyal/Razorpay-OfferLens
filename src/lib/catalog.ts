import { hashPhone, type Category } from "./offerEngine";

export interface Product {
  id: string;
  name: string;
  price: number;
  /** Profit per item before any offer. */
  margin: number;
  category: Category;
  kind: string;
  blurb: string;
  details: string[];
  sizes: string[];
  tint: string;
}

/** Prices and margins match orderMargin() in offerEngine.ts. */
export const PRODUCTS: Product[] = [
  {
    id: "1", name: "Everyday Socks", price: 500, margin: 100, category: "A", kind: "Accessories",
    blurb: "Soft, cushioned socks that stay up all day.",
    details: ["Breathable cotton blend", "Seamless toe", "Three pairs per pack"],
    sizes: ["S", "M", "L"], tint: "#E6F1EC",
  },
  {
    id: "2", name: "Canvas Sneakers", price: 2000, margin: 300, category: "A", kind: "Footwear",
    blurb: "Light lace-up sneakers for everyday wear.",
    details: ["Cotton canvas upper", "Cushioned insole", "Rubber outsole"],
    sizes: ["UK 6", "UK 7", "UK 8", "UK 9", "UK 10"], tint: "#E5EDF8",
  },
  {
    id: "3", name: "Structured Tote Bag", price: 1000, margin: 500, category: "B", kind: "Bags",
    blurb: "A roomy tote with a firm base that keeps its shape.",
    details: ["Water-resistant canvas", "Inside zip pocket", "Fits a 14-inch laptop"],
    sizes: ["One size"], tint: "#F3ECE1",
  },
  {
    id: "4", name: "Premium Leather Shoes", price: 3000, margin: 1100, category: "C", kind: "Footwear",
    blurb: "Polished leather lace-ups for work and occasions.",
    details: ["Full-grain leather upper", "Leather-lined", "Stitched sole"],
    sizes: ["UK 6", "UK 7", "UK 8", "UK 9", "UK 10"], tint: "#F3E7DF",
  },
];

export function findProduct(id: string | undefined): Product | undefined {
  return PRODUCTS.find((p) => p.id === id);
}

export function clampQty(value: string | undefined): number {
  const n = Number.parseInt(value ?? "1", 10);
  return Number.isFinite(n) ? Math.min(5, Math.max(1, n)) : 1;
}

export interface Persona {
  name: string;
  phone: string;
  priorOrders: number;
  address: { line: string; city: string; pin: string };
}

export const PERSONAS: Persona[] = [
  { name: "Rohan", phone: "9876543210", priorOrders: 4, address: { line: "14, 5th Cross, Indiranagar", city: "Bengaluru", pin: "560038" } },
  { name: "Ananya", phone: "9811122233", priorOrders: 0, address: { line: "B-22, Hauz Khas Enclave", city: "New Delhi", pin: "110016" } },
];

export interface Shopper {
  label: string;
  phoneHash: string;
  isNew: boolean;
  priorOrders: number;
  persona: Persona | null;
}

/** Test shoppers keep fixed histories; any other number is new until it has paid here. */
export function identifyShopper(phone: string, paidHashes: string[]): Shopper | null {
  if (!/^\d{10}$/.test(phone)) return null;
  const phoneHash = hashPhone(phone);
  const persona = PERSONAS.find((p) => p.phone === phone) ?? null;
  const priorOrders = persona ? persona.priorOrders : paidHashes.filter((h) => h === phoneHash).length;
  return { label: persona?.name ?? `Guest ••${phone.slice(-2)}`, phoneHash, isNew: priorOrders === 0, priorOrders, persona };
}
