"use client"

import { createContext, useContext, useState, useEffect, useMemo, useRef } from "react"
import { Button } from "@/components/ui/button"
import {
  Loader2,
  ChevronDown,
  Key,
  X,
  Copy,
  Check,
  Plus,
  ArrowUp,
  ArrowRight,
} from "lucide-react"
import ReactMarkdown, { type Components } from "react-markdown"
import remarkGfm from "remark-gfm"
import { BrandMark } from "./brand-mark"
import { ModelSelector } from "./model-selector"
import UploadFAB from "@/components/ui/upload-fab"
import { cn, scrollBehavior } from "@/lib/utils"
import { apiFetch, apiJson } from "@/lib/api"
import { citedNumbers, remarkCitations, stripCitations, stripUnfinishedCitation } from "@/lib/citations"
import { getLocalApiKey, hasOwnApiKey } from "@/lib/api-key"
import { DEFAULT_MODEL, getSavedModel } from "@/lib/models"
import { reportError, showErrorDialog } from "@/lib/error-dialog"
import type { ChatMessage, ConversationDetail, ConversationSummary, Source } from "./types"

const FREE_CHAT_LIMIT = 5
const FREE_CHAT_COUNT_KEY = "knowai-free-chat-count"

function getFreeCount(): number {
  return parseInt(localStorage.getItem(FREE_CHAT_COUNT_KEY) ?? "0", 10)
}

function incrementFreeCount(): number {
  const next = getFreeCount() + 1
  localStorage.setItem(FREE_CHAT_COUNT_KEY, String(next))
  return next
}

/**
 * Shorten a filename for inline use, keeping the extension so the file is
 * still recognisable. A long name otherwise wraps the single-row composer
 * placeholder onto a second, clipped line.
 */
function shortenFilename(name: string, limit = 34): string {
  if (name.length <= limit) return name
  const dot = name.lastIndexOf(".")
  const ext = dot > 0 && name.length - dot <= 6 ? name.slice(dot) : ""
  const stem = ext ? name.slice(0, dot) : name
  return `${stem.slice(0, Math.max(1, limit - ext.length - 1)).trimEnd()}…${ext}`
}

function normalizeMarkdownText(text: string): string {
  return text
    .replace(/\r\n/g, "\n")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/\u2028|\u2029/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
}

async function copyToClipboard(text: string) {
  if (typeof navigator === "undefined" || !navigator.clipboard) {
    throw new Error("Clipboard API unavailable")
  }

  await navigator.clipboard.writeText(text)
}

function inferCodeLanguage(className?: string) {
  const match = className?.match(/language-([\w+-]+)/)
  if (!match) return "Code"
  return match[1].replace(/^\w/, (char) => char.toUpperCase())
}

function CopyButton({
  text,
  label,
  className,
}: {
  text: string
  label: string
  className?: string
}) {
  const [copied, setCopied] = useState(false)

  const handleCopy = async () => {
    try {
      await copyToClipboard(text)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1600)
    } catch {
      setCopied(false)
    }
  }

  return (
    <button
      type="button"
      onClick={handleCopy}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-md px-2 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground pointer-coarse:min-h-11 pointer-coarse:px-3",
        className
      )}
      aria-label={label}
      title={label}
    >
      {copied ? <Check className="h-3.5 w-3.5 text-primary" /> : <Copy className="h-3.5 w-3.5" />}
      <span aria-live="polite">{copied ? "Copied" : "Copy"}</span>
    </button>
  )
}

function CodeBlock({
  className,
  children,
}: {
  className?: string
  children?: React.ReactNode
}) {
  const codeText = String(children ?? "").replace(/\n$/, "")
  const languageLabel = inferCodeLanguage(className)

  return (
    <div className="my-5 overflow-hidden rounded-xl border border-border bg-muted/50">
      <div className="flex items-center justify-between border-b border-border py-1 pl-4 pr-1.5">
        <span className="text-xs font-medium text-muted-foreground">{languageLabel}</span>
        <CopyButton text={codeText} label="Copy code block" />
      </div>
      <pre className="overflow-x-auto px-4 py-3.5 text-[13px] leading-6 text-foreground scrollbar-thin">
        <code className={cn("font-mono", className)}>{children}</code>
      </pre>
    </div>
  )
}

type Citable = { sources: Source[]; onOpenSource: (source: Source) => void }

const CitableContext = createContext<Citable>({ sources: [], onOpenSource: () => {} })

const numberStyle =
  "inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-[5px] bg-evidence px-1 font-sans text-[11px] font-semibold not-italic leading-none tabular-nums text-evidence-foreground"

/** A small number after a claim. Opens the passage the claim came from. */
function Citation({ number }: { number: number }) {
  const { sources, onOpenSource } = useContext(CitableContext)
  const source = sources.find((item) => item.number === number)
  if (!source) return null

  const where = source.page ? `${source.filename}, page ${source.page}` : source.filename
  return (
    <button
      type="button"
      onClick={() => onOpenSource(source)}
      aria-label={`Passage ${number}: ${where}`}
      title={where}
      // The invisible edge makes it easier to hit than it looks.
      className={cn(
        numberStyle,
        "relative ml-1 align-[2px] outline-none transition-shadow after:absolute after:-inset-x-0.5 after:-inset-y-2 hover:ring-2 hover:ring-evidence-line focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:h-6 pointer-coarse:min-w-6 pointer-coarse:text-xs"
      )}
    >
      {number}
    </button>
  )
}

const markdownComponents: Components = {
  // Only our own plugin produces these; HTML in an answer is not rendered.
  cite: ({ node }) => <Citation number={Number(node?.properties.dataNumber)} />,
  p: ({ children }) => (
    <p className="my-4 text-[15px] leading-7 text-foreground">{children}</p>
  ),
  h1: ({ children }) => (
    <h1 className="mt-8 mb-4 text-2xl font-semibold tracking-tight text-foreground">
      {children}
    </h1>
  ),
  h2: ({ children }) => (
    <h2 className="mt-7 mb-3 text-xl font-semibold tracking-tight text-foreground">
      {children}
    </h2>
  ),
  h3: ({ children }) => (
    <h3 className="mt-6 mb-3 text-base font-semibold text-foreground">{children}</h3>
  ),
  ul: ({ children }) => (
    <ul className="my-4 ml-5 list-disc space-y-2 text-[15px] leading-7">{children}</ul>
  ),
  ol: ({ children }) => (
    <ol className="my-4 ml-5 list-decimal space-y-2 text-[15px] leading-7">{children}</ol>
  ),
  li: ({ children }) => <li className="pl-1 marker:text-muted-foreground">{children}</li>,
  blockquote: ({ children }) => (
    <blockquote className="my-5 border-l-2 border-primary/30 pl-4 text-[15px] italic text-muted-foreground">
      {children}
    </blockquote>
  ),
  hr: () => <hr className="my-6 border-border/70" />,
  a: ({ children, ...props }) => (
    <a
      {...props}
      className="font-medium text-primary underline underline-offset-4 transition-colors hover:text-primary/80"
    >
      {children}
    </a>
  ),
  table: ({ children }) => (
    <div className="my-5 overflow-x-auto rounded-xl border border-border">
      <table className="min-w-full border-collapse text-sm">{children}</table>
    </div>
  ),
  thead: ({ children }) => <thead className="bg-muted/70 text-left">{children}</thead>,
  th: ({ children }) => <th className="px-4 py-3 font-medium text-foreground">{children}</th>,
  td: ({ children }) => (
    <td className="border-t border-border/60 px-4 py-3 align-top text-foreground/90">
      {children}
    </td>
  ),
  code: ({ children, className, ...props }) => {
    const codeText = String(children ?? "")
    const isBlock = Boolean(className?.includes("language-")) || codeText.includes("\n")

    // Models often fence a single word or name. A whole code panel for that
    // breaks up the sentence, so show it as inline code.
    const isShortFence =
      !className && codeText.endsWith("\n") && !codeText.trim().includes("\n") && codeText.trim().length <= 40

    if (isShortFence) {
      return (
        <p className="my-4">
          <code className="rounded-md bg-muted px-1.5 py-0.5 font-mono text-[13px]">{codeText.trim()}</code>
        </p>
      )
    }

    if (isBlock) {
      return <CodeBlock className={className}>{children}</CodeBlock>
    }

    return (
      <code
        {...props}
        className="rounded-md bg-muted px-1.5 py-0.5 font-mono text-[13px] text-foreground"
      >
        {children}
      </code>
    )
  },
  pre: ({ children }) => <>{children}</>,
  strong: ({ children }) => <strong className="font-semibold text-foreground">{children}</strong>,
}

function MarkdownMessage({
  text,
  streaming = false,
  sources,
  onOpenSource,
}: {
  text: string
  streaming?: boolean
  sources: Source[]
  onOpenSource: (source: Source) => void
}) {
  // Answers saved before citations have unnumbered passages, and are left as is.
  const known = useMemo(() => new Set(sources.flatMap((source) => source.number ?? [])), [sources])
  const citable = useMemo(() => ({ sources, onOpenSource }), [sources, onOpenSource])
  const normalized = normalizeMarkdownText(text)
  const content = streaming && known.size > 0 ? stripUnfinishedCitation(normalized) : normalized

  if (!content && !streaming) return null

  return (
    <div className={cn("markdown-message max-w-none text-foreground", streaming && "typing-cursor")}>
      {content ? (
        <CitableContext.Provider value={citable}>
          <ReactMarkdown
            remarkPlugins={known.size > 0 ? [remarkGfm, [remarkCitations, { known }]] : [remarkGfm]}
            components={markdownComponents}
          >
            {content}
          </ReactMarkdown>
        </CitableContext.Provider>
      ) : (
        <span>&nbsp;</span>
      )}
    </div>
  )
}

function toChatMessages(detail: ConversationDetail): ChatMessage[] {
  return detail.messages.map((message) => ({
    type: message.role === "user" ? "user" : "ai",
    text: message.content,
    sources: message.role === "ai" ? message.sources : undefined,
  }))
}

export default function ChatPanel({
  docId,
  documentName,
  activeConversationId,
  activeConversation,
  onConversationActivated,
  onConversationChanged,
  onUpload,
  onOpenSource,
}: {
  docId: string | null
  documentName: string | null
  activeConversationId: string | null
  activeConversation: ConversationSummary | null
  onConversationActivated: (conversation: Pick<ConversationSummary, "id" | "scope" | "doc_id">) => void
  onConversationChanged: () => Promise<ConversationSummary[]>
  onUpload: (docId: string) => void
  /** Opens the reader pane at the passage an answer was grounded in. */
  onOpenSource: (source: Source) => void
}) {
  const isWorkspace = docId === null
  const draftKey = activeConversationId
    ? `chat-draft-${activeConversationId}`
    : isWorkspace
      ? "chat-draft-workspace"
      : `chat-draft-${docId}`

  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [input, setInput] = useState("")
  const [loading, setLoading] = useState(false)
  const [conversationLoading, setConversationLoading] = useState(false)
  const [aiTyping, setAiTyping] = useState("")
  const [typingSources, setTypingSources] = useState<Source[]>([])
  const [selectedModel, setSelectedModel] = useState(() => getSavedModel() ?? DEFAULT_MODEL)
  const [showScrollBtn, setShowScrollBtn] = useState(false)
  // Before the first word arrives: looking for passages, then writing.
  const [waitingFor, setWaitingFor] = useState<"passages" | "answer" | null>(null)
  const [showKeyBanner, setShowKeyBanner] = useState(false)

  const scrollAreaRef = useRef<HTMLDivElement>(null)
  // Follow the answer as it grows, until the reader scrolls up to re-read.
  const followRef = useRef(true)
  // A conversation this panel has just created by sending its first message.
  // Its messages are already on screen, so it must not be fetched over them.
  const createdConversationRef = useRef<string | null>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    if (!hasOwnApiKey() && getFreeCount() >= FREE_CHAT_LIMIT) {
      setShowKeyBanner(true)
    }
  }, [])

  useEffect(() => {
    const storedDraft = localStorage.getItem(draftKey) ?? ""
    setInput(storedDraft)
  }, [draftKey])

  useEffect(() => {
    if (input.trim()) {
      localStorage.setItem(draftKey, input)
    } else {
      localStorage.removeItem(draftKey)
    }
  }, [draftKey, input])

  useEffect(() => {
    let cancelled = false

    if (activeConversationId && activeConversationId === createdConversationRef.current) {
      createdConversationRef.current = null
      return
    }
    createdConversationRef.current = null
    followRef.current = true

    const loadConversation = async () => {
      if (!activeConversationId) {
        setMessages([])
        setConversationLoading(false)
        return
      }

      setConversationLoading(true)
      try {
        const detail = await apiJson<ConversationDetail>(`/conversations/${activeConversationId}`)
        if (!cancelled) {
          setMessages(toChatMessages(detail))
        }
      } catch (err) {
        if (!cancelled) {
          setMessages([])
          reportError(err, {
            title: "Couldn't load conversation",
            message: "This conversation's history couldn't be loaded. Please try again.",
          })
        }
      } finally {
        if (!cancelled) {
          setConversationLoading(false)
        }
      }
    }

    void loadConversation()

    return () => {
      cancelled = true
    }
  }, [activeConversationId])

  useEffect(() => {
    const el = scrollAreaRef.current
    // Jump rather than glide: a smooth scroll restarted on every word lags
    // behind the text it is following.
    if (el && followRef.current) el.scrollTop = el.scrollHeight
  }, [messages, aiTyping, waitingFor])

  const handleScroll = () => {
    const el = scrollAreaRef.current
    if (!el) return
    const atBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 80
    followRef.current = atBottom
    setShowScrollBtn(!atBottom)
  }

  const scrollToBottom = () => {
    const el = scrollAreaRef.current
    el?.scrollTo({ top: el.scrollHeight, behavior: scrollBehavior() })
  }

  const adjustHeight = () => {
    const ta = textareaRef.current
    if (!ta) return
    ta.style.height = "auto"
    ta.style.height = `${Math.min(ta.scrollHeight, 160)}px`
  }

  const sendMessage = async () => {
    const trimmed = input.trim()
    if (!trimmed || loading || activeConversation?.document_deleted) return

    const userMessage: ChatMessage = { type: "user", text: trimmed }
    setMessages((prev) => [...prev, userMessage])
    setInput("")
    setAiTyping("")
    setTypingSources([])
    setWaitingFor("passages")
    followRef.current = true
    setLoading(true)
    localStorage.removeItem(draftKey)

    if (textareaRef.current) textareaRef.current.style.height = "auto"

    const localApiKey = getLocalApiKey()

    try {
      const res = await apiFetch("/chat/", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(isWorkspace ? { scope: "workspace" } : { scope: "document", doc_id: docId }),
          ...(activeConversationId ? { conversation_id: activeConversationId } : {}),
          question: trimmed,
          model: selectedModel,
          ...(localApiKey ? { api_key: localApiKey } : {}),
        }),
      })

      const nextConversationId = res.headers.get("X-Conversation-Id")
      if (nextConversationId && nextConversationId !== activeConversationId) {
        createdConversationRef.current = nextConversationId
        onConversationActivated({
          id: nextConversationId,
          scope: isWorkspace ? "workspace" : "document",
          doc_id: docId,
        })
      }

      if (res.headers.get("X-Fallback-Key") === "true" && !hasOwnApiKey()) {
        const count = incrementFreeCount()
        if (count >= FREE_CHAT_LIMIT) setShowKeyBanner(true)
      }

      if (!res.body) throw new Error("No response body from server.")

      const reader = res.body.getReader()
      const decoder = new TextDecoder()
      let aiResponse = ""
      let pendingSources: Source[] = []
      let finalized = false
      let buffer = ""
      setWaitingFor("answer")

      const finalizeMessage = async () => {
        if (finalized) return
        finalized = true
        if (aiResponse.trim()) {
          setMessages((prev) => [
            ...prev,
            { type: "ai", text: normalizeMarkdownText(aiResponse), sources: pendingSources },
          ])
        }
        setAiTyping("")
        await onConversationChanged()
      }

      while (true) {
        const { done, value } = await reader.read()
        if (done) {
          await finalizeMessage()
          break
        }
        // A long event can arrive in pieces: keep the unfinished line for later.
        buffer += decoder.decode(value, { stream: true })
        const lines = buffer.split("\n")
        buffer = lines.pop() ?? ""

        for (const line of lines) {
          if (!line.startsWith("data: ")) continue
          const data = line.slice(6).trim()
          if (!data) continue

          if (data === "[DONE]") {
            await finalizeMessage()
            return
          }

          try {
            const parsed = JSON.parse(data)
            if (parsed?.error) {
              // Only blame the key when it is the user's own.
              const ownKeyRejected = parsed.key_rejected && res.headers.get("X-Fallback-Key") !== "true"
              showErrorDialog(
                ownKeyRejected
                  ? {
                      title: "Your API key was rejected",
                      message: "OpenRouter didn't accept your key. Check it in the API key settings, or remove it to go back to the free responses.",
                      code: "CHAT_KEY_REJECTED",
                    }
                  : {
                      title: "The model couldn't answer",
                      message: "Try a different model, or ask about a shorter document.",
                      code: "CHAT_MODEL_ERROR",
                    }
              )
              setAiTyping("")
              await onConversationChanged()
              return
            }
            if (parsed?.rate_limit) {
              showErrorDialog({
                title: "Model rate limit reached",
                message: "Please try again later, or add your own OpenRouter API key.",
                code: "CHAT_RATE_LIMITED",
              })
              setAiTyping("")
              await onConversationChanged()
              return
            }
            if (parsed?.sources) {
              // All passages come first, then again only those worth keeping.
              pendingSources = parsed.sources
              setTypingSources(parsed.sources)
              continue
            }
            const delta = parsed?.choices?.[0]?.delta?.content
            if (delta) {
              aiResponse += delta
              await new Promise((resolve) => setTimeout(resolve, 18))
              setWaitingFor(null)
              setAiTyping(aiResponse)
            }
          } catch {
            aiResponse += data
            setAiTyping(aiResponse)
          }
        }
      }
    } catch (err) {
      setAiTyping("")
      reportError(err, { title: "Message not sent", message: "Something went wrong sending your message. Please try again." })
    } finally {
      setWaitingFor(null)
      setLoading(false)
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault()
      void sendMessage()
    }
  }

  return (
    <div className="flex h-full flex-col">
      <div className="relative min-h-0 flex-1">
      <div
        ref={scrollAreaRef}
        onScroll={handleScroll}
        className="h-full overflow-y-auto scrollbar-thin"
      >
        {conversationLoading ? (
          <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            Loading conversation...
          </div>
        ) : messages.length === 0 && !loading ? (
          <div className="mx-auto flex min-h-full max-w-2xl flex-col justify-center px-5 py-10 sm:px-6">
            <p
              className="truncate text-sm font-medium text-primary"
              title={isWorkspace ? undefined : (documentName ?? undefined)}
            >
              Grounded in {isWorkspace ? "all documents" : (documentName ?? "this document")}
            </p>
            <h2 className="mt-2 text-balance font-display text-3xl font-semibold tracking-tight sm:text-4xl">
              {isWorkspace ? "Ask anything across your documents" : "Ask anything about this document"}
            </h2>
            <p className="mt-3 max-w-lg text-[15px] leading-relaxed text-muted-foreground">
              Answers come with the passages behind them, so you can check the source before you trust it.
            </p>

            <div className="mt-8 divide-y divide-border border-y border-border">
              {(isWorkspace
                ? [
                    { label: "Overview", question: "Summarize the main topics in my documents" },
                    { label: "Find", question: "What dates or deadlines are mentioned?" },
                    { label: "Compare", question: "Where do my documents agree or disagree?" },
                  ]
                : [
                    { label: "Overview", question: "Summarize this document" },
                    { label: "Extract", question: "What are the key points?" },
                    { label: "Explain", question: "Explain the main topic" },
                  ]
              ).map(({ label, question }) => (
                <button
                  key={question}
                  onClick={() => {
                    setInput(question)
                    textareaRef.current?.focus()
                  }}
                  className="group flex min-h-14 w-full items-center justify-between gap-4 px-1 py-3 text-left transition-colors hover:text-primary"
                >
                  <span className="min-w-0">
                    <span className="block text-xs text-muted-foreground">
                      {label}
                    </span>
                    <span className="mt-0.5 block text-[15px] font-medium">{question}</span>
                  </span>
                  <ArrowRight className="size-4 shrink-0 text-muted-foreground transition-colors group-hover:text-primary" />
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="mx-auto max-w-3xl space-y-9 px-5 py-8 sm:px-6">
            {messages.map((msg, i) => (
              <MessageBubble
                key={i}
                type={msg.type}
                text={msg.text}
                sources={msg.sources}
                onOpenSource={onOpenSource}
              />
            ))}

            {loading && (aiTyping || waitingFor) && (
              <AnswerRow>
                {aiTyping ? (
                  <MarkdownMessage
                    text={aiTyping}
                    streaming
                    sources={typingSources}
                    onOpenSource={onOpenSource}
                  />
                ) : (
                  <p role="status" className="animate-pulse py-0.5 text-[15px] leading-7 text-muted-foreground">
                    {waitingFor === "passages"
                      ? isWorkspace
                        ? "Searching your documents…"
                        : "Searching this document…"
                      : "Writing an answer from the passages found…"}
                  </p>
                )}
              </AnswerRow>
            )}
          </div>
        )}
      </div>

      {showScrollBtn && (
        <button
          onClick={scrollToBottom}
          className="absolute bottom-3 left-1/2 z-10 flex -translate-x-1/2 items-center gap-1.5 rounded-full border border-border bg-background px-3 py-1.5 text-xs text-muted-foreground shadow-md transition-colors hover:text-foreground pointer-coarse:min-h-11 pointer-coarse:px-4"
        >
          <ChevronDown className="size-3.5" />
          Scroll to bottom
        </button>
      )}
      </div>

      {showKeyBanner && (
        <div className="mx-4 mb-2 flex shrink-0 items-start gap-3 rounded-xl border border-warning/30 bg-warning/8 px-4 py-3 text-sm">
          <Key className="mt-0.5 h-4 w-4 shrink-0 text-warning" />
          <div className="min-w-0 flex-1">
            <p className="font-medium text-foreground">
              You&apos;ve used {FREE_CHAT_LIMIT} free AI responses
            </p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Add your own{" "}
              <a
                href="https://openrouter.ai/keys"
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium underline underline-offset-2"
              >
                OpenRouter API key
              </a>{" "}
              in the sidebar to use your own OpenRouter limits.
            </p>
          </div>
          <button
            onClick={() => setShowKeyBanner(false)}
            aria-label="Dismiss"
            className="-m-2 shrink-0 p-2 text-muted-foreground transition-colors hover:text-foreground"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      <div className="shrink-0 bg-background px-4 pb-4 pt-2">
        <div className="mx-auto max-w-3xl">
          {activeConversation?.document_deleted && (
            <div className="mb-3 rounded-2xl border border-destructive/20 bg-destructive/5 px-4 py-3 text-sm text-destructive">
              This conversation is read-only because its source document was deleted.
            </div>
          )}
          <div className="relative flex flex-col rounded-2xl border border-border bg-card shadow-sm transition-[border-color,box-shadow] focus-within:border-primary/50 focus-within:ring-[3px] focus-within:ring-ring/15">
            <textarea
              ref={textareaRef}
              value={input}
              onChange={(e) => {
                setInput(e.target.value)
                adjustHeight()
              }}
              onKeyDown={handleKeyDown}
              placeholder={activeConversation?.document_deleted
                ? "This conversation is read-only because the document was removed."
                : isWorkspace
                  ? "Ask a question across all documents..."
                  : "Ask a question about " +
                    (documentName ? shortenFilename(documentName) : "this document") +
                    "..."}
              aria-label="Your question"
              rows={1}
              disabled={loading || conversationLoading || activeConversation?.document_deleted}
              className="max-h-40 w-full resize-none overflow-y-auto bg-transparent px-4 pt-3.5 pb-2 text-base leading-relaxed md:text-[15px] outline-none placeholder:truncate placeholder:text-muted-foreground disabled:opacity-60 scrollbar-thin"
            />
            <div className="flex items-center justify-between gap-2 px-3 pb-2.5">
              <div className="flex min-w-0 items-center gap-2">
                <div className="max-w-[200px]">
                  <ModelSelector value={selectedModel} onChange={setSelectedModel} />
                </div>
                <UploadFAB
                  onUpload={onUpload}
                  trigger={
                    <Button
                      variant="outline"
                      size="icon"
                      title="Upload a document"
                      className="shrink-0 rounded-lg text-muted-foreground hover:text-foreground pointer-coarse:size-11"
                    >
                      <Plus className="size-4" />
                      <span className="sr-only">Upload a document</span>
                    </Button>
                  }
                />
              </div>

              <div className="flex shrink-0 items-center gap-2.5">
                <span className="hidden text-xs text-muted-foreground sm:inline pointer-coarse:hidden">
                  Shift + Enter for new line
                </span>
                <Button
                  onClick={() => void sendMessage()}
                  disabled={loading || conversationLoading || !input.trim() || activeConversation?.document_deleted}
                  size="icon"
                  aria-label="Send question"
                  className="shrink-0 rounded-lg pointer-coarse:size-11"
                >
                  {loading ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    <ArrowUp className="size-4" />
                  )}
                </Button>
              </div>
            </div>
          </div>
          <p className="mt-2 text-center text-xs text-muted-foreground">
            Answers are limited to{" "}
            {isWorkspace ? "your uploaded documents" : "the uploaded document"}
            . Verify important information.
          </p>
        </div>
      </div>
    </div>
  )
}

/** An answer sits straight on the page, marked by the logo rather than a card. */
function AnswerRow({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-2.5 sm:flex-row sm:gap-4">
      <BrandMark className="size-7 drop-shadow-none" />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  )
}

const MIN_VISIBLE = 2
const MAX_VISIBLE = 4

/**
 * The passages the answer was grounded in: those it cites, then the strongest
 * of the rest. The first few are always on show, since checking them is the
 * point; each opens the reader at that passage.
 */
function Evidence({
  sources,
  cited,
  onOpenSource,
}: {
  sources: Source[]
  cited: number[]
  onOpenSource: (source: Source) => void
}) {
  const [showAll, setShowAll] = useState(false)
  const isCited = (source: Source) => source.number !== undefined && cited.includes(source.number)
  const withText = sources.filter((source) => source.text)
  const citedCount = withText.filter(isCited).length
  const citable = [...withText.filter(isCited), ...withText.filter((source) => !isCited(source))]

  if (citable.length === 0) {
    // Older answers were stored before passages were kept; name the files at least.
    return (
      <p className="text-[13px] leading-6 text-muted-foreground">
        <span className="font-medium text-foreground">Sources</span>{" "}
        {Array.from(new Set(sources.map((source) => source.filename))).join(", ")}
      </p>
    )
  }

  const visibleCount = Math.min(Math.max(citedCount, MIN_VISIBLE), MAX_VISIBLE)
  const visible = showAll ? citable : citable.slice(0, visibleCount)
  const hiddenCount = citable.length - visibleCount

  return (
    <section aria-label="Evidence">
      <p className="mb-1.5 text-[13px] text-muted-foreground">
        <span className="font-medium text-foreground">Evidence</span> · {citable.length}{" "}
        {citable.length === 1 ? "passage" : "passages"}
      </p>

      <ul className="space-y-1">
        {visible.map((source, index) => (
          <li key={`${source.doc_id}-${source.page ?? "x"}-${index}`}>
            <button
              onClick={() => onOpenSource(source)}
              className="group relative block w-full rounded-r-lg border-l-[3px] border-evidence-line/60 py-2 pl-3.5 pr-3 text-left transition-colors hover:border-evidence-line hover:bg-evidence/25"
            >
              <span className="flex items-baseline justify-between gap-3 text-[13px]">
                <span className="flex min-w-0 items-baseline">
                  {isCited(source) && (
                    <span className={cn(numberStyle, "mr-2 shrink-0")}>{source.number}</span>
                  )}
                  <span className="truncate font-medium text-foreground" title={source.filename}>
                    {source.filename}
                  </span>
                  {source.page && (
                    <span className="shrink-0 text-muted-foreground">&nbsp;· page {source.page}</span>
                  )}
                </span>
                <span className="shrink-0 text-xs text-muted-foreground transition-colors group-hover:text-foreground">
                  {source.page ? "Open page" : "View passage"}
                </span>
              </span>
              <span className="mt-0.5 line-clamp-2 text-[13px] leading-6 text-muted-foreground">
                {truncatePassage(source.text ?? "")}
              </span>
            </button>
          </li>
        ))}
      </ul>

      {hiddenCount > 0 && (
        <button
          onClick={() => setShowAll(!showAll)}
          aria-expanded={showAll}
          className="mt-1 rounded-md py-1.5 text-[13px] font-medium text-primary underline-offset-4 hover:underline pointer-coarse:min-h-11"
        >
          {showAll ? "Show fewer" : `Show ${hiddenCount} more`}
        </button>
      )}
    </section>
  )
}

function truncatePassage(text: string, limit = 240) {
  const clean = text.replace(/\s+/g, " ").trim()
  return clean.length > limit ? `${clean.slice(0, limit).replace(/\s+\S*$/, "")}…` : clean
}

const NO_SOURCES: Source[] = []

function MessageBubble({
  type,
  text,
  sources,
  onOpenSource,
}: ChatMessage & { onOpenSource: (source: Source) => void }) {
  if (type === "user") {
    return (
      <div className="flex justify-end">
        <div className="max-w-[85%] whitespace-pre-wrap rounded-2xl rounded-br-md bg-accent px-4 py-2.5 text-[15px] leading-7 text-accent-foreground [overflow-wrap:anywhere]">
          {text}
        </div>
      </div>
    )
  }

  const hasNumbers = sources?.some((source) => source.number !== undefined)

  return (
    <AnswerRow>
      <MarkdownMessage text={text} sources={sources ?? NO_SOURCES} onOpenSource={onOpenSource} />
      <div className="-ml-2 mt-2">
        <CopyButton text={hasNumbers ? stripCitations(text) : text} label="Copy answer" />
      </div>
      {sources && sources.length > 0 && (
        <div className="mt-3">
          <Evidence sources={sources} cited={citedNumbers(text)} onOpenSource={onOpenSource} />
        </div>
      )}
    </AnswerRow>
  )
}
