export function inr(n: number): string {
  return Number.isFinite(n) ? `₹${Math.round(n).toLocaleString("en-IN")}` : "No limit";
}
/** Cost per extra order; infinite means the coupon added no measurable orders. */
export function cost(n: number): string {
  return Number.isFinite(n) ? inr(n) : "No extra orders";
}
/** A 95% cost range. An infinite top end means zero extra orders is still plausible. */
export function costRange(low: number, high: number): string {
  if (!Number.isFinite(low)) return "no measurable extra orders";
  return Number.isFinite(high) ? `${inr(low)} to ${inr(high)}` : `${inr(low)} or more`;
}
export function lakh(n: number): string {
  if (n < 5000) return "₹0";
  return `₹${(n / 1e5).toFixed(1)}L`;
}
export function pct(x: number, digits = 1): string {
  return `${(x * 100).toFixed(digits)}%`;
}
export function time(ts: number): string {
  return new Date(ts).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
}
