import type { Metadata } from "next";
import "@fontsource-variable/inter";
import "./globals.css";
import { TopBar } from "@/components/TopBar";

export const metadata: Metadata = {
  title: "RAY OfferLens",
  description: "Find out which shoppers need a coupon, and stop paying for the rest.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased">
        <TopBar />
        {children}
      </body>
    </html>
  );
}
