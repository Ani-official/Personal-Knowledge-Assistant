"use client"

import { useEffect, useState } from "react"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import type { ConversationSummary } from "./types"

export default function RenameDialog({
  conversation,
  onClose,
  onRename,
}: {
  /** The chat being renamed, or null while the dialog is closed. */
  conversation: ConversationSummary | null
  onClose: () => void
  onRename: (conversationId: string, title: string) => void
}) {
  const [title, setTitle] = useState("")

  useEffect(() => {
    if (conversation) setTitle(conversation.title)
  }, [conversation])

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault()
    const next = title.trim()
    if (!conversation || !next) return
    if (next !== conversation.title) onRename(conversation.id, next)
    onClose()
  }

  return (
    <Dialog open={conversation !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <form onSubmit={handleSubmit} className="grid gap-4">
          <DialogHeader>
            <DialogTitle>Rename chat</DialogTitle>
            <DialogDescription>Choose a name that will help you find it later.</DialogDescription>
          </DialogHeader>
          <Input
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            onFocus={(event) => event.target.select()}
            aria-label="Chat name"
            autoFocus
          />
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={!title.trim()}>
              Rename
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
