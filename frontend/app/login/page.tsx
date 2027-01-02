"use client"

import { Suspense, useEffect } from "react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"

import AuthForm from "@/components/auth/auth-form"
import { BRAND_NAME, BrandMark, BrandWordmark } from "@/components/dashboard/brand-mark"
import EvidencePreview from "@/components/landing/evidence-preview"
import { Skeleton } from "@/components/ui/skeleton"
import { LOGIN_NOTICES } from "@/lib/api-errors"
import { isSafeNext } from "@/lib/session"
import { useAuth } from "@/lib/useAuth"

function LoginScreen() {
  const router = useRouter()
  const params = useSearchParams()
  const { status } = useAuth()

  const nextParam = params.get("next")
  const next = isSafeNext(nextParam) ? nextParam : "/dashboard"
  const reason = params.get("reason")
  const notice = reason ? LOGIN_NOTICES[reason] : undefined

  // Already signed in (e.g. in another tab) — nothing to do here.
  useEffect(() => {
    if (status === "authenticated") router.replace(next)
  }, [status, next, router])

  if (status !== "unauthenticated") return <FormPlaceholder />

  return (
    <AuthForm mode={params.get("mode") === "signup" ? "signup" : "signin"} notice={notice} redirectTo={next} />
  )
}

/** Holds the form's place while we find out whether the visitor is signed in. */
function FormPlaceholder() {
  return (
    <div aria-hidden>
      <Skeleton className="h-10 w-3/4" />
      <Skeleton className="mt-4 h-5 w-full" />
      <Skeleton className="mt-8 h-11 w-full" />
      <Skeleton className="mt-16 h-11 w-full" />
      <Skeleton className="mt-10 h-11 w-full" />
    </div>
  )
}

export default function LoginPage() {
  return (
    <div className="grid min-h-dvh bg-background lg:grid-cols-2">
      <div className="flex flex-col px-5 py-5 sm:px-10">
        <Link href="/" aria-label={BRAND_NAME} className="flex items-center gap-3 self-start py-1">
          <BrandMark className="size-9" />
          <BrandWordmark className="text-lg" />
        </Link>
        <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-10">
          <Suspense fallback={<FormPlaceholder />}>
            <LoginScreen />
          </Suspense>
        </main>
      </div>

      <aside className="hidden items-center justify-center border-l border-border bg-muted/50 p-10 lg:flex xl:p-16">
        <div className="w-full max-w-lg">
          <EvidencePreview />
          <p className="mt-6 text-center text-sm text-muted-foreground">
            An example: the answer, and the passage it came from.
          </p>
        </div>
      </aside>
    </div>
  )
}
