import { cleanup, render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"

import ChatPanel from "@/components/dashboard/chat-panel"
import type { Source } from "@/components/dashboard/types"
import { ErrorDialogHost } from "@/components/ui/error-dialog"
import { dismissErrorDialog } from "@/lib/error-dialog"
import { setSession } from "@/lib/session"
import { jsonResponse, makeToken } from "./helpers"

const passage = (n: number): Source => ({
  doc_id: "d1",
  filename: "handbook.pdf",
  score: 0.9,
  page: n,
  text: `Passage number ${n}.`,
})

const sse = (...events: unknown[]) =>
  events.map((event) => `data: ${typeof event === "string" ? event : JSON.stringify(event)}\n\n`).join("")

/** Answers by URL, since the model list and the chat are requested separately. */
function routeFetch(routes: Record<string, () => Response | Promise<Response>>) {
  const fetch = vi.fn(async (input: RequestInfo | URL) => {
    const url = String(input)
    const match = Object.keys(routes).find((path) => url.includes(path))
    return match ? routes[match]() : jsonResponse(200, { data: [] })
  })
  vi.stubGlobal("fetch", fetch)
  return fetch
}

function renderPanel(props: Partial<React.ComponentProps<typeof ChatPanel>> = {}) {
  setSession(makeToken(), "email")
  const all: React.ComponentProps<typeof ChatPanel> = {
    docId: "d1",
    documentName: "handbook.pdf",
    activeConversationId: null,
    activeConversation: null,
    onConversationActivated: () => {},
    onConversationChanged: async () => [],
    onUpload: () => {},
    onOpenSource: () => {},
    ...props,
  }
  const view = render(<ChatPanel {...all} />)
  return { rerender: (next: Partial<typeof all>) => view.rerender(<ChatPanel {...all} {...next} />) }
}

const conversation = (sources: Source[], content = "You get 24 days.") =>
  jsonResponse(200, {
    id: "c1",
    messages: [
      { id: 1, role: "user", content: "How much leave?", sources: [], created_at: "" },
      { id: 2, role: "ai", content, sources, created_at: "" },
    ],
  })

describe("ChatPanel evidence", () => {
  it("shows the strongest passages without a click, and opens one in the reader", async () => {
    routeFetch({ "/conversations/c1": () => conversation([passage(1), passage(2), passage(3)]) })
    const onOpenSource = vi.fn()
    renderPanel({ activeConversationId: "c1", onOpenSource })

    expect(await screen.findByText("Passage number 1.")).toBeInTheDocument()
    expect(screen.getByText("Passage number 2.")).toBeInTheDocument()
    expect(screen.queryByText("Passage number 3.")).not.toBeInTheDocument()

    await userEvent.click(screen.getByRole("button", { name: "Show 1 more" }))
    await userEvent.click(screen.getByText("Passage number 3."))
    expect(onOpenSource).toHaveBeenCalledWith(passage(3))
  })

  it("names the files for answers saved before passages were kept", async () => {
    const old = { doc_id: "d1", filename: "old.pdf", score: 1 }
    routeFetch({ "/conversations/c1": () => conversation([old, old]) })
    renderPanel({ activeConversationId: "c1" })
    expect((await screen.findByText("Sources")).parentElement).toHaveTextContent(/^Sources old\.pdf$/)
  })

  it("shows a single fenced word inline instead of as a code panel", async () => {
    routeFetch({ "/conversations/c1": () => conversation([], "The command is:\n\n```\nSELECT\n```") })
    renderPanel({ activeConversationId: "c1" })
    expect(await screen.findByText("SELECT")).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "Copy code block" })).not.toBeInTheDocument()
  })
})

const numbered = (...numbers: number[]): Source[] => numbers.map((n) => ({ ...passage(n), number: n }))

describe("ChatPanel citations", () => {
  const open = async (sources: Source[], content: string, onOpenSource = vi.fn()) => {
    routeFetch({ "/conversations/c1": () => conversation(sources, content) })
    renderPanel({ activeConversationId: "c1", onOpenSource })
    await screen.findByRole("button", { name: "Copy answer" })
    return onOpenSource
  }

  it("opens the passage a claim came from", async () => {
    const onOpenSource = await open(numbered(1, 2, 3), "You get **24 days** [P3]. Ask early [P1, P2].")
    expect(screen.getByText(/You get/).textContent).toBe("You get 24 days3. Ask early12.")
    await userEvent.click(screen.getByRole("button", { name: "Passage 3: handbook.pdf, page 3" }))
    expect(onOpenSource).toHaveBeenCalledWith(numbered(3)[0])
  })

  it("drops a citation with no matching passage", async () => {
    await open(numbered(1, 2), "You get 24 days [P9].")
    expect(screen.getByText("You get 24 days.")).toBeInTheDocument()
  })

  it("leaves the document's own references and code alone", async () => {
    await open(numbered(1, 2), "As shown in [1], run `x[P1]`.")
    expect(screen.getByText(/As shown/).textContent).toBe("As shown in [1], run x[P1].")
    expect(screen.queryByRole("button", { name: /^Passage/ })).not.toBeInTheDocument()
  })

  it("leaves answers saved before citations as they were", async () => {
    await open([passage(1)], "Priority [P1] items.")
    expect(screen.getByText("Priority [P1] items.")).toBeInTheDocument()
  })

  it("lists cited passages first", async () => {
    await open(numbered(1, 2, 3, 4, 5), "One [P5]. Two [P3].")
    const list = screen.getByRole("region", { name: "Evidence" })
    expect(list).toHaveTextContent(/Passage number 3\..*Passage number 5\./)
    expect(list).not.toHaveTextContent("Passage number 1.")
  })

  it("copies the answer without citations", async () => {
    const user = userEvent.setup()
    await open(numbered(1), "You get 24 days [P1].")
    await user.click(screen.getByRole("button", { name: "Copy answer" }))
    expect(await navigator.clipboard.readText()).toBe("You get 24 days.")
  })
})

describe("ChatPanel sending", () => {
  it("says what it is doing, then keeps the new chat on screen without reloading it", async () => {
    let respond!: (response: Response) => void
    const fetch = routeFetch({ "/chat/": () => new Promise<Response>((resolve) => (respond = resolve)) })
    const onConversationActivated = vi.fn()
    const { rerender } = renderPanel({ onConversationActivated })

    await userEvent.type(screen.getByRole("textbox", { name: "Your question" }), "How much leave?")
    await userEvent.click(screen.getByRole("button", { name: "Send question" }))
    expect(screen.getByRole("status")).toHaveTextContent("Searching this document…")

    respond(
      new Response(
        sse({ choices: [{ delta: { content: "24 days." } }] }, { sources: [passage(4)] }, "[DONE]"),
        { status: 200, headers: { "X-Conversation-Id": "c9" } }
      )
    )
    await waitFor(() => expect(onConversationActivated).toHaveBeenCalled())
    rerender({ activeConversationId: "c9", onConversationActivated })

    expect(await screen.findByText("Passage number 4.")).toBeInTheDocument()
    expect(screen.getByText("How much leave?")).toBeInTheDocument()
    expect(screen.getByText("24 days.")).toBeInTheDocument()
    expect(screen.queryByRole("status")).not.toBeInTheDocument()
    expect(fetch.mock.calls.some(([url]) => String(url).includes("/conversations/c9"))).toBe(false)
  })
})

describe("ChatPanel streaming", () => {
  it("handles events split across network chunks, and cites while still writing", async () => {
    let body!: ReadableStreamDefaultController<Uint8Array>
    const stream = new ReadableStream<Uint8Array>({ start: (controller) => void (body = controller) })
    routeFetch({ "/chat/": () => new Response(stream, { status: 200 }) })
    renderPanel()
    await userEvent.type(screen.getByRole("textbox", { name: "Your question" }), "Hi")
    await userEvent.click(screen.getByRole("button", { name: "Send question" }))

    const send = (text: string) => body.enqueue(new TextEncoder().encode(text))
    const delta = (content: string) => sse({ choices: [{ delta: { content } }] })
    const first = sse({ sources: numbered(1, 2) })
    send(first.slice(0, 40))
    send(first.slice(40))
    send(delta("You get 24 days [P"))
    expect(await screen.findByText("You get 24 days")).toBeInTheDocument()
    send(delta("1]."))
    expect(await screen.findByRole("button", { name: /^Passage 1:/ })).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "Copy answer" })).not.toBeInTheDocument()

    send(sse({ sources: numbered(1) }, "[DONE]"))
    expect(await screen.findByRole("button", { name: "Copy answer" })).toBeInTheDocument()
    expect(screen.getByText(/You get/).textContent).toBe("You get 24 days1.")
    expect(screen.queryByText(/sources/)).not.toBeInTheDocument()
  })
})

describe("ChatPanel API key", () => {
  async function ask(events: unknown[], headers: Record<string, string> = {}) {
    const fetch = routeFetch({ "/chat/": () => new Response(sse(...events), { status: 200, headers }) })
    renderPanel()
    await userEvent.type(screen.getByRole("textbox", { name: "Your question" }), "Hi")
    await userEvent.click(screen.getByRole("button", { name: "Send question" }))
    const calls = fetch.mock.calls as unknown as [string, RequestInit][]
    await waitFor(() => expect(calls.some(([url]) => url.includes("/chat/"))).toBe(true))
    return JSON.parse(String(calls.find(([url]) => url.includes("/chat/"))![1].body))
  }

  it("sends a key saved in this browser", async () => {
    localStorage.setItem("user-api-key", " sk-local ")
    expect((await ask(["[DONE]"])).api_key).toBe("sk-local")
  })

  it("leaves the key out when there is none, or when one is linked to the account", async () => {
    expect(await ask(["[DONE]"])).not.toHaveProperty("api_key")
    cleanup()
    localStorage.setItem("user-api-key", "sk-old")
    localStorage.setItem("knowai-key-linked", "true")
    expect(await ask(["[DONE]"])).not.toHaveProperty("api_key")
  })

  it("blames the key only when it is the user's own", async () => {
    const rejected = { error: "Upstream API error", key_rejected: true }
    await ask([rejected])
    render(<ErrorDialogHost />)
    expect(await screen.findByText("Your API key was rejected")).toBeInTheDocument()
    cleanup()
    dismissErrorDialog()
    await ask([rejected], { "X-Fallback-Key": "true" })
    render(<ErrorDialogHost />)
    expect(await screen.findByText("The model couldn't answer")).toBeInTheDocument()
  })
})
