import Link from "next/link";

export function StoreHeader() {
  return (
    <header className="border-b border-line">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-6 gap-y-2 px-4 py-4">
        <Link href="/store/products" className="text-xl font-extrabold tracking-tight">Stryde Athletics</Link>
        <a href="/dashboard" target="_blank" rel="noopener" className="text-sm font-medium text-blue-ink underline-offset-4 hover:underline">
          Merchant View: Open RAY Dashboard →
        </a>
      </div>
    </header>
  );
}
