import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { APIKeyManager } from "@/components/dashboard/api-key-manager"
import { clearSession, setSession } from "@/lib/session"
import { apiError, jsonResponse, makeToken } from "./helpers"

/** A server that holds (or doesn't hold) a key, and can refuse to delete it. */
function fakeServer({ hasKey, failDelete = false }: { hasKey: boolean; failDelete?: boolean }) {
  const server = { hasKey }
  const fetch = vi.fn(async (_url: string, init?: RequestInit) => {
    if (init?.method === "DELETE") {
      if (failDelete) return apiError(500, "INTERNAL_ERROR")
      server.hasKey = false
      return new Response(null, { status: 204 })
    }
    if (init?.method === "POST") server.hasKey = true
    return jsonResponse(200, { has_key: server.hasKey })
  })
  vi.stubGlobal("fetch", fetch)
  return server
}

beforeEach(() => setSession(makeToken(), "email"))

describe("APIKeyManager", () => {
  it("deletes a linked key from the account", async () => {
    const server = fakeServer({ hasKey: true })
    render(<APIKeyManager />)
    await userEvent.click(await screen.findByRole("button", { name: "Remove Key" }))
    expect(await screen.findByText("Not Set")).toBeInTheDocument()
    expect(server.hasKey).toBe(false)
    expect(localStorage.getItem("knowai-key-linked")).toBeNull()
  })

  it("still shows the key as linked when the server couldn't delete it", async () => {
    fakeServer({ hasKey: true, failDelete: true })
    render(<APIKeyManager />)
    await userEvent.click(await screen.findByRole("button", { name: "Remove Key" }))
    await waitFor(() => expect(screen.getByRole("button", { name: "Remove Key" })).toBeEnabled())
    expect(screen.getByText("Linked")).toBeInTheDocument()
    expect(localStorage.getItem("knowai-key-linked")).toBe("true")
  })

  it("drops the browser's copy once the key is linked", async () => {
    fakeServer({ hasKey: false })
    localStorage.setItem("user-api-key", "sk-mine")
    render(<APIKeyManager />)
    expect(await screen.findByDisplayValue("sk-mine")).toBeInTheDocument()
    await userEvent.click(screen.getByRole("button", { name: "Link Account" }))
    expect(await screen.findByText("Linked")).toBeInTheDocument()
    expect(localStorage.getItem("user-api-key")).toBeNull()
  })

  it("removes a key saved only in this browser", async () => {
    fakeServer({ hasKey: false })
    localStorage.setItem("user-api-key", "sk-mine")
    render(<APIKeyManager />)
    await userEvent.click(await screen.findByRole("button", { name: "Remove Key" }))
    expect(await screen.findByText("Not Set")).toBeInTheDocument()
    expect(localStorage.getItem("user-api-key")).toBeNull()
  })

  it("does not leave a key behind for the next person to sign in", () => {
    localStorage.setItem("user-api-key", "sk-mine")
    localStorage.setItem("knowai-key-linked", "true")
    clearSession()
    expect(localStorage.getItem("user-api-key")).toBeNull()
    expect(localStorage.getItem("knowai-key-linked")).toBeNull()
  })
})
