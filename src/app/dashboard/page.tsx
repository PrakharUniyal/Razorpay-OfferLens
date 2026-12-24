import type { Metadata } from "next";
import { Dashboard } from "@/components/dashboard/Dashboard";

export const metadata: Metadata = { title: "RAY OfferLens | Razorpay Dashboard" };

export default function DashboardPage() {
  return <Dashboard />;
}
