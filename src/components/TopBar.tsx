"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { describeSegment } from "@/lib/offerEngine";
import { resetDemo, useSharedState } from "@/lib/sharedState";

export function TopBar() {
  const onDashboard = usePathname().startsWith("/dashboard");
  const rule = useSharedState().rules.SAVE150;
  const tab = (active: boolean) =>
    `rounded px-3 py-1 text-sm font-medium ${active ? "bg-white text-navy" : "text-white/80 hover:text-white"}`;

  return (
    <div className="sticky top-0 z-40 flex h-12 items-center gap-3 bg-[#061a2e] px-4 text-white">
      <span className="hidden text-sm font-semibold sm:block">RAY OfferLens</span>
      <nav aria-label="Switch view" className="flex rounded-md bg-white/10 p-0.5">
        <Link href="/store/products" className={tab(!onDashboard)} aria-current={!onDashboard ? "page" : undefined}>Store</Link>
        <Link href="/dashboard" className={tab(onDashboard)} aria-current={onDashboard ? "page" : undefined}>Dashboard</Link>
      </nav>
      <p className="hidden min-w-0 flex-1 truncate text-sm text-white/75 md:block" data-testid="live-rule">
        SAVE150 goes to: <span className="font-medium text-white">{describeSegment(rule.segment)}</span>
      </p>
      <div className="ml-auto flex items-center gap-4 text-sm">
        <a href={onDashboard ? "/store/products" : "/dashboard"} target="_blank" rel="noopener" className="hidden text-white/80 underline-offset-4 hover:text-white hover:underline sm:block">
          Open {onDashboard ? "store" : "dashboard"} in new tab
        </a>
        <button onClick={() => { resetDemo(); window.scrollTo({ top: 0 }); }} className="text-white/80 underline-offset-4 hover:text-white hover:underline">Reset demo</button>
      </div>
    </div>
  );
}
