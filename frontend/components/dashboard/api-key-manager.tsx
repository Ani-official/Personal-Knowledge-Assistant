"use client"

import { useEffect, useState } from "react"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { toast } from "sonner"
import { apiFetch, apiJson } from "@/lib/api"
import { reportError, showErrorDialog } from "@/lib/error-dialog"
import { forgetApiKey, getLocalApiKey, LINKED_API_KEY_FLAG, markApiKeyLinked, saveLocalApiKey } from "@/lib/api-key"
import { getToken } from "@/lib/session"

const API_KEY_REQUIRED = {
  title: "API key required",
  message: "Paste your OpenRouter API key first.",
  code: "API_KEY_REQUIRED",
}
import { Key, ExternalLink, Eye, EyeOff, Check, AlertCircle } from "lucide-react"

export type KeyStatus = "none" | "local" | "linked"

/**
 * Where the user's key currently lives. Shared with the sidebar footer so its
 * badge and this panel never disagree.
 */
export async function readApiKeyStatus(): Promise<KeyStatus> {
  if (getToken()) {
    try {
      const data = await apiJson<{ has_key?: boolean }>("/api-key/status")
      // Keep the browser's note in step with the account: the key may have
      // been linked or removed on another device.
      if (data.has_key) {
        localStorage.setItem(LINKED_API_KEY_FLAG, "true")
        return "linked"
      }
      localStorage.removeItem(LINKED_API_KEY_FLAG)
    } catch (err) {
      // Best effort: fall back to the browser-stored key. Session-ending
      // errors have already been routed to the session-expired screen.
      console.error("Failed to check key status:", err)
    }
  }
  return getLocalApiKey() ? "local" : "none"
}

export function APIKeyManager({
  onStatusChange,
}: {
  onStatusChange?: (status: KeyStatus) => void
}) {
  const [apiKey, setApiKey] = useState("")
  const [showKey, setShowKey] = useState(false)
  const [loading, setLoading] = useState(false)
  const [keyStatus, setKeyStatusState] = useState<KeyStatus>("none")

  const setKeyStatus = (status: KeyStatus) => {
    setKeyStatusState(status)
    onStatusChange?.(status)
  }

  useEffect(() => {
    void checkKeyStatus()
  }, [])

  const checkKeyStatus = async () => {
    const status = await readApiKeyStatus()
    if (status === "local") setApiKey(getLocalApiKey() ?? "")
    setKeyStatus(status)
  }

  const handleLocalSave = () => {
    if (!apiKey.trim()) {
      showErrorDialog(API_KEY_REQUIRED)
      return
    }

    if (!apiKey.trim().startsWith("sk-")) {
      showErrorDialog({
        title: "Invalid API key",
        message: "OpenRouter API keys start with “sk-”. Check the key and try again.",
        code: "API_KEY_INVALID_FORMAT",
      })
      return
    }

    saveLocalApiKey(apiKey.trim())
    setKeyStatus("local")
    toast.success("API key saved to browser storage")
  }

  const handleLinkToAccount = async () => {
    if (!apiKey.trim()) {
      showErrorDialog(API_KEY_REQUIRED)
      return
    }

    setLoading(true)
    try {
      await apiFetch("/api-key/", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ api_key: apiKey.trim() }),
      })
      toast.success("API key linked successfully")
      markApiKeyLinked()
      setApiKey("")
      setKeyStatus("linked")
    } catch (err) {
      reportError(err, { title: "Couldn't link API key", message: "Your API key couldn't be linked. Please try again." })
    } finally {
      setLoading(false)
    }
  }


  const handleRemoveKey = async () => {
    setLoading(true)
    try {
      // Only say it's gone once the account's copy really is.
      if (keyStatus === "linked") await apiFetch("/api-key/", { method: "DELETE" })
      forgetApiKey()
      setApiKey("")
      setKeyStatus("none")
      toast.success("API key removed")
    } catch (err) {
      reportError(err, { title: "Couldn't remove API key", message: "Your API key is still linked to your account. Please try again." })
    } finally {
      setLoading(false)
    }
  }

  const getStatusBadge = () => {
    switch (keyStatus) {
      case "linked":
        return (
          <Badge variant="default" className="text-xs">
            <Check className="w-3 h-3 mr-1" />
            Linked
          </Badge>
        )
      case "local":
        return (
          <Badge variant="secondary" className="text-xs">
            <AlertCircle className="w-3 h-3 mr-1" />
            Local
          </Badge>
        )
      default:
        return (
          <Badge variant="outline" className="text-xs">
            Not Set
          </Badge>
        )
    }
  }

  return (
    <div className="border rounded-lg p-3 bg-card">
      {/* Header */}
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2">
          <Key className="w-4 h-4 text-muted-foreground" />
          <span className="text-sm font-medium">API Key</span>
        </div>
        {getStatusBadge()}
      </div>

      {keyStatus === "linked" ? (
        /* Linked State - Compact */
        <div className="space-y-2">
          <div className="flex items-center gap-2 p-2 bg-primary/8 rounded text-xs border border-primary/20">
            <Check className="w-3 h-3 text-primary flex-shrink-0" />
            <span className="text-foreground font-medium">Securely linked to account</span>
          </div>
          <Button variant="outline" size="sm" onClick={handleRemoveKey} disabled={loading} className="w-full h-7 text-xs bg-transparent">
            {loading ? "Removing..." : "Remove Key"}
          </Button>
        </div>
      ) : (
        /* Setup State - Compact */
        <div className="space-y-2">
          {/* API Key Input */}
          <div className="relative">
            <Input
              type={showKey ? "text" : "password"}
              placeholder="sk-or-v1-..."
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              className="pr-8 h-8 text-xs"
            />
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="absolute right-0 top-0 h-8 w-8 hover:bg-transparent"
              aria-label={showKey ? "Hide API key" : "Show API key"}
              onClick={() => setShowKey(!showKey)}
            >
              {showKey ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
            </Button>
          </div>

          {/* Help text - Compact */}
          <div className="text-xs text-muted-foreground">
            <span>Need a key? </span>
            <a
              href="https://openrouter.ai/keys"
              target="_blank"
              rel="noopener noreferrer"
              className="text-primary hover:underline inline-flex items-center gap-1"
            >
              Get free credits <ExternalLink className="w-3 h-3" />
            </a>
          </div>

          {/* Action Buttons */}
          <div className="flex gap-2 pb-2">
            <Button
              variant="outline"
              size="sm"
              onClick={handleLocalSave}
              disabled={!apiKey.trim()}
              className="flex-1 h-7 text-xs bg-transparent"
            >
              Save Local
            </Button>
            <Button
              size="sm"
              onClick={handleLinkToAccount}
              disabled={!apiKey.trim() || loading}
              className="flex-1 h-7 text-xs"
            >
              {loading ? "Linking..." : "Link Account"}
            </Button>
          </div>
          {keyStatus === "local" && (
            <Button variant="outline" size="sm" onClick={handleRemoveKey} disabled={loading} className="w-full h-7 text-xs bg-transparent">
              Remove Key
            </Button>
          )}
          <div className="p-3 text-xs text-muted-foreground bg-muted/60 rounded-md space-y-1">
            <p>
              <strong>Save Locally:</strong> Kept in this browser and sent with each question. Removed when you sign out.
            </p>
            <p>
              <strong>Link to Account:</strong> Encrypted and stored securely on our servers
            </p>
          </div>

        </div>
      )}
    </div>
  )
}
