"use client"

import { useEffect } from "react"

/** Goes back with Esc, which also closes a picture. It does not leave the app. */
export default function EscapeKey() {
  useEffect(() => {
    const pages = history.length
    const goBack = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.repeat || event.isComposing) {
        return
      }
      // The key already does something there
      const isUsed =
        event.defaultPrevented ||
        document.fullscreenElement ||
        document.querySelector("dialog[open]") ||
        (event.target as Element).closest?.("input, textarea, select")
      // Older browsers only tell that there are more pages than at the start
      const canGoBack = window.navigation?.canGoBack ?? history.length > pages
      if (!isUsed && canGoBack) {
        history.back()
      }
    }
    addEventListener("keydown", goBack)
    return () => removeEventListener("keydown", goBack)
  }, [])

  return null
}
