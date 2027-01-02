"use client"

import type React from "react"

import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { useId, useState } from "react"
import { Eye, EyeOff, Loader2 } from "lucide-react"
import { ERROR_CODES, parseApiError, toApiError } from "@/lib/api-errors"
import { showErrorDialog } from "@/lib/error-dialog"
import { POST_LOGIN_NEXT_KEY, apiBase, isSafeNext, navigation, setSession } from "@/lib/session"

// Google Logo Component
const GoogleLogo = ({ className }: { className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
    <path
      fill="#4285F4"
      d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
    />
    <path
      fill="#34A853"
      d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
    />
    <path
      fill="#FBBC05"
      d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
    />
    <path
      fill="#EA4335"
      d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
    />
  </svg>
)

const PASSWORD_MIN_LENGTH = 8
const PASSWORD_MAX_BYTES = 72

/** Client-side checks that mirror the API, so obvious mistakes never leave the browser. */
export function validateCredentials(
  isSignup: boolean,
  email: string,
  password: string,
  confirmPassword: string
): string | null {
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim())) return ERROR_CODES.AUTH_EMAIL_INVALID
  if (!isSignup) return password ? null : ERROR_CODES.AUTH_PASSWORD_REQUIRED
  if (password.length < PASSWORD_MIN_LENGTH) return ERROR_CODES.AUTH_PASSWORD_TOO_SHORT
  if (new TextEncoder().encode(password).length > PASSWORD_MAX_BYTES) return ERROR_CODES.AUTH_PASSWORD_TOO_LONG
  if (password !== confirmPassword) return ERROR_CODES.AUTH_PASSWORD_MISMATCH
  return null
}

/** Email and Google sign-in, and sign-up. Shown on /login. */
export default function AuthForm({
  mode = "signin",
  notice,
  redirectTo = "/dashboard",
}: {
  mode?: "signin" | "signup"
  /** An informational line above the form, e.g. why the user is signing in again. */
  notice?: string
  /** Where to go after signing in. Must be a same-origin path. */
  redirectTo?: string
}) {
  const id = useId()
  const [isSignup, setIsSignup] = useState(mode === "signup")
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [googleLoading, setGoogleLoading] = useState(false)

  const handleGoogleAuth = () => {
    setGoogleLoading(true)
    try {
      sessionStorage.setItem(POST_LOGIN_NEXT_KEY, isSafeNext(redirectTo) ? redirectTo : "/dashboard")
    } catch {
      // Storage blocked: the callback falls back to /dashboard.
    }
    window.location.href = `${apiBase()}/auth/login/google`
  }

  const switchMode = (signup: boolean) => {
    setIsSignup(signup)
    setPassword("")
    setConfirmPassword("")
    setShowPassword(false)
    setShowConfirmPassword(false)
  }

  const toggleMode = () => switchMode(!isSignup)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    const invalid = validateCredentials(isSignup, email, password, confirmPassword)
    if (invalid) {
      showErrorDialog({ code: invalid })
      return
    }

    setLoading(true)
    try {
      const res = await fetch(`${apiBase()}${isSignup ? "/auth/signup" : "/auth/login"}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), password }),
      })

      if (!res.ok) {
        const error = await parseApiError(res)
        if (error.code === ERROR_CODES.AUTH_USE_GOOGLE_SIGNIN) {
          showErrorDialog(error, { label: "Continue with Google", onSelect: handleGoogleAuth })
        } else if (error.code === ERROR_CODES.AUTH_EMAIL_TAKEN) {
          showErrorDialog(error, { label: "Sign in instead", onSelect: () => switchMode(false) })
        } else {
          showErrorDialog(error)
        }
        return
      }

      const data = await res.json()
      if (typeof data?.access_token !== "string") {
        showErrorDialog({ code: ERROR_CODES.INVALID_RESPONSE })
        return
      }
      setSession(data.access_token, "email")
      navigation.go(isSafeNext(redirectTo) ? redirectTo : "/dashboard")
    } catch (error) {
      showErrorDialog(toApiError(error))
    } finally {
      setLoading(false)
    }
  }

  const passwordField = (
    fieldId: string,
    label: string,
    value: string,
    onChange: (value: string) => void,
    shown: boolean,
    setShown: (shown: boolean) => void
  ) => (
    <div>
      <label htmlFor={fieldId} className="mb-1.5 block text-sm font-medium">
        {label}
      </label>
      <div className="relative">
        <Input
          id={fieldId}
          type={shown ? "text" : "password"}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="h-11 pr-11"
          required
          autoComplete={isSignup ? "new-password" : "current-password"}
          aria-describedby={isSignup && fieldId.endsWith("password") ? `${id}-hint` : undefined}
        />
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={`${shown ? "Hide" : "Show"} ${label.toLowerCase()}`}
          className="absolute right-0 top-0 size-11 text-muted-foreground hover:bg-transparent hover:text-foreground"
          onClick={() => setShown(!shown)}
        >
          {shown ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
        </Button>
      </div>
    </div>
  )

  return (
    <div>
      <h1 className="font-display text-4xl font-semibold tracking-tight">
        {isSignup ? "Create your account" : "Welcome back"}
      </h1>
      <p className="mt-3 text-muted-foreground">
        {isSignup ? "Start asking your documents questions." : "Sign in to get back to your documents."}
      </p>

      {notice && (
        <p role="status" className="mt-6 rounded-lg bg-accent px-4 py-3 text-sm leading-6 text-accent-foreground">
          {notice}
        </p>
      )}

      <Button
        type="button"
        variant="outline"
        className="mt-8 h-11 w-full"
        onClick={handleGoogleAuth}
        disabled={googleLoading}
      >
        {googleLoading ? <Loader2 className="size-4 animate-spin" /> : <GoogleLogo className="size-5" />}
        Continue with Google
      </Button>

      <div className="my-6 flex items-center gap-4 text-sm text-muted-foreground">
        <span className="h-px flex-1 bg-border" />
        or use your email
        <span className="h-px flex-1 bg-border" />
      </div>

      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <div>
          <label htmlFor={`${id}-email`} className="mb-1.5 block text-sm font-medium">
            Email
          </label>
          <Input
            id={`${id}-email`}
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="h-11"
            required
            autoComplete="email"
          />
        </div>

        <div>
          {passwordField(`${id}-password`, "Password", password, setPassword, showPassword, setShowPassword)}
          {isSignup && (
            <p id={`${id}-hint`} className="mt-1.5 text-sm text-muted-foreground">
              At least {PASSWORD_MIN_LENGTH} characters.
            </p>
          )}
        </div>

        {isSignup &&
          passwordField(
            `${id}-confirm`,
            "Confirm password",
            confirmPassword,
            setConfirmPassword,
            showConfirmPassword,
            setShowConfirmPassword
          )}

        <Button type="submit" className="h-11 w-full" disabled={loading}>
          {loading && <Loader2 className="size-4 animate-spin" />}
          {loading ? (isSignup ? "Creating account…" : "Signing in…") : isSignup ? "Create account" : "Sign in"}
        </Button>
      </form>

      {isSignup && (
        <p className="mt-4 text-sm leading-6 text-muted-foreground">
          By creating an account, you agree to our{" "}
          <a href="/terms" target="_blank" rel="noopener" className="text-primary underline underline-offset-4">
            Terms
          </a>{" "}
          and{" "}
          <a href="/privacy" target="_blank" rel="noopener" className="text-primary underline underline-offset-4">
            Privacy
          </a>{" "}
          pages.
        </p>
      )}

      <p className="mt-8 text-sm text-muted-foreground">
        {isSignup ? "Already have an account?" : "New here?"}{" "}
        <button
          type="button"
          className="font-medium text-primary underline-offset-4 hover:underline pointer-coarse:min-h-11"
          onClick={toggleMode}
        >
          {isSignup ? "Sign in" : "Create an account"}
        </button>
      </p>
    </div>
  )
}
