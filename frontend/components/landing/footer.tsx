import Link from "next/link"

import { BRAND_NAME, BrandMark } from "@/components/dashboard/brand-mark"

export default function Footer() {
  return (
    <footer className="border-t border-border px-5 py-10 sm:px-6">
      <div className="mx-auto flex max-w-6xl flex-col gap-6 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <BrandMark className="size-8 drop-shadow-none" />
          <p>Ask your documents. Check the evidence.</p>
        </div>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-1">
          <Link href="/terms" className="py-2 transition-colors hover:text-foreground">Terms</Link>
          <Link href="/privacy" className="py-2 transition-colors hover:text-foreground">Privacy</Link>
          <p className="py-2">© {new Date().getFullYear()} {BRAND_NAME}</p>
        </div>
      </div>
    </footer>
  )
}
