"use client"

import Link from "next/link"
import { ArrowRight } from "lucide-react"

import { Button } from "@/components/ui/button"
import { useAuth } from "@/lib/useAuth"

/** New visitors go to sign-up; people already signed in go to their workspace. */
export default function StartButton({ className }: { className?: string }) {
  const { status } = useAuth()
  const signedIn = status === "authenticated"

  return (
    <Button asChild size="lg" className={className}>
      <Link href={signedIn ? "/dashboard" : "/login?mode=signup"}>
        {signedIn ? "Open workspace" : "Get started"}
        <ArrowRight className="size-4" />
      </Link>
    </Button>
  )
}
