import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"

import DashboardSidebar from "@/components/dashboard/sidebar"
import { jsonResponse, mockFetch } from "./helpers"

const now = new Date().toISOString()

function renderSidebar() {
  mockFetch(jsonResponse(200, { has_key: false }))
  const handlers = {
    onSelectDocument: vi.fn(),
    onSelectWorkspace: vi.fn(),
    onSelectConversation: vi.fn(),
    onStartNewChat: vi.fn(),
    onUpload: vi.fn(),
    onDeleteDocument: vi.fn(),
    onRenameConversation: vi.fn(),
    onDeleteConversation: vi.fn(),
  }
  render(
    <DashboardSidebar
      {...handlers}
      documents={[
        { doc_id: "d1", filename: "ready.pdf", status: "done", upload_time: now, page_count: 1, page_label: "page" },
        { doc_id: "d2", filename: "busy.pdf", status: "processing", upload_time: now, page_count: null, page_label: "page" },
      ]}
      conversations={[
        {
          id: "c1", title: "Leave policy", scope: "document", doc_id: "d1", created_at: now, updated_at: now,
          document_filename: "ready.pdf", document_deleted: false, message_count: 2,
        },
      ]}
      activeDocId={null}
      activeConversationId={null}
    />
  )
  return handlers
}

describe("DashboardSidebar", () => {
  it("opens chats and finished documents from the keyboard", async () => {
    const handlers = renderSidebar()
    screen.getByRole("button", { name: /^Leave policy/ }).focus()
    await userEvent.keyboard("{Enter}")
    expect(handlers.onSelectConversation).toHaveBeenCalledWith("c1")

    screen.getByRole("button", { name: /^ready\.pdf/ }).focus()
    await userEvent.keyboard("{Enter}")
    expect(handlers.onSelectDocument).toHaveBeenCalledWith("d1")
    expect(screen.getByRole("button", { name: /^busy\.pdf/ })).toBeDisabled()
  })

  it("renames a chat from its menu", async () => {
    const handlers = renderSidebar()
    await userEvent.click(screen.getByRole("button", { name: "Options for Leave policy" }))
    await userEvent.click(await screen.findByRole("menuitem", { name: "Rename" }))
    const input = await screen.findByRole("textbox", { name: "Chat name" })
    await userEvent.clear(input)
    await userEvent.type(input, "Holiday rules{Enter}")
    expect(handlers.onRenameConversation).toHaveBeenCalledWith("c1", "Holiday rules")
  })

  it("asks before deleting a chat", async () => {
    const handlers = renderSidebar()
    await userEvent.click(screen.getByRole("button", { name: "Options for Leave policy" }))
    await userEvent.click(await screen.findByRole("menuitem", { name: "Delete" }))
    expect(handlers.onDeleteConversation).not.toHaveBeenCalled()
    await userEvent.click(await screen.findByRole("button", { name: "Delete" }))
    expect(handlers.onDeleteConversation).toHaveBeenCalledWith("c1")
  })
})
