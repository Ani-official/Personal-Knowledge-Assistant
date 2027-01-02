/**
 * The user's own OpenRouter key, as this browser knows it.
 *
 * A key is either saved here ("local") and sent with each question, or linked
 * to the account, where the server looks it up and this browser only remembers
 * that it exists. A linked key wins, which matches what the key panel shows.
 */

// Historical names: renaming them would lose keys people have already saved.
export const LOCAL_API_KEY = "user-api-key"
export const LINKED_API_KEY_FLAG = "knowai-key-linked"

const CHANGED = "api-key-changed"

/** The key to send with a question, or null when the server should choose. */
export function getLocalApiKey(): string | null {
  if (typeof window === "undefined" || localStorage.getItem(LINKED_API_KEY_FLAG)) return null
  return localStorage.getItem(LOCAL_API_KEY)?.trim() || null
}

export function hasOwnApiKey(): boolean {
  if (typeof window === "undefined") return false
  return !!localStorage.getItem(LINKED_API_KEY_FLAG) || getLocalApiKey() !== null
}

export function saveLocalApiKey(key: string) {
  localStorage.setItem(LOCAL_API_KEY, key)
  window.dispatchEvent(new Event(CHANGED))
}

/** The account now holds the key, so this browser's copy is no longer needed. */
export function markApiKeyLinked() {
  localStorage.setItem(LINKED_API_KEY_FLAG, "true")
  localStorage.removeItem(LOCAL_API_KEY)
  window.dispatchEvent(new Event(CHANGED))
}

export function forgetApiKey() {
  localStorage.removeItem(LOCAL_API_KEY)
  localStorage.removeItem(LINKED_API_KEY_FLAG)
  window.dispatchEvent(new Event(CHANGED))
}

/** Calls back when the key is saved, linked or removed anywhere on the page. */
export function onApiKeyChange(callback: () => void): () => void {
  window.addEventListener(CHANGED, callback)
  return () => window.removeEventListener(CHANGED, callback)
}
