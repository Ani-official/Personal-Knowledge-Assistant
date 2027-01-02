"use client"

import Link from "next/link"
import { ArrowRight, Menu, MoonStar } from "lucide-react"
import { useTheme } from "next-themes"

import AuthDialog from "@/components/ui/auth-dialog"
import { BRAND_NAME, BrandMark, BrandWordmark } from "@/components/dashboard/brand-mark"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { ThemeToggle } from "@/components/ui/theme-toggle"
import { Button } from "@/components/ui/button"
import { useAuth } from "@/lib/useAuth"

const LINKS = [
  { href: "/#features", label: "Features" },
  { href: "/#audience", label: "Use cases" },
  { href: "/#faq", label: "FAQ" },
]

export default function Navbar() {
  const { resolvedTheme, setTheme } = useTheme()
  const { status } = useAuth()

  return (
    <header className="sticky top-0 z-50 border-b border-border/60 bg-background/75 backdrop-blur-xl">
      <div className="mx-auto flex h-18 max-w-7xl items-center justify-between px-4 sm:px-6">
        <Link href="/" className="flex items-center gap-3 text-lg font-semibold" aria-label={BRAND_NAME}>
          <BrandMark className="size-10 drop-shadow-md" />
          <div>
            <BrandWordmark className="block leading-none" />
            <div className="mt-1 hidden text-xs font-medium tracking-[0.2em] text-muted-foreground sm:block">GROUNDED Q&amp;A</div>
          </div>
        </Link>

        <nav className="hidden items-center gap-7 text-sm font-medium text-muted-foreground md:flex">
          {LINKS.map(({ href, label }) => (
            <Link key={href} href={href} className="py-2 transition-colors hover:text-foreground">
              {label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <div className="hidden md:block">
            <ThemeToggle />
          </div>
          {status === "authenticated" ? (
            <Button asChild size="sm" className="h-10 gap-1.5 rounded-full px-4">
              <Link href="/dashboard">
                Dashboard <ArrowRight className="size-3.5" />
              </Link>
            </Button>
          ) : (
            <AuthDialog />
          )}

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" aria-label="Open menu" className="size-11 md:hidden">
                <Menu className="size-5" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-52">
              {LINKS.map(({ href, label }) => (
                <DropdownMenuItem key={href} asChild className="min-h-11">
                  <Link href={href}>{label}</Link>
                </DropdownMenuItem>
              ))}
              <DropdownMenuSeparator />
              <DropdownMenuItem
                className="min-h-11"
                onSelect={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
              >
                <MoonStar />
                Switch theme
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </header>
  )
}
