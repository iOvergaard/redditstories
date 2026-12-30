import { useSyncExternalStore } from "react"

/**
 * Remembers how the reader last looked at each community, as a list of stories or as
 * a collage of its pictures. Both have the same address, but the browser and Next.js
 * keep pages by their address. So links say which one they want, and ViewLink removes
 * that again. For a page without it, next.config.js keeps the same in a cookie.
 */
export type View = "list" | "collage"

const getKey = (path: string) => `view:${path}`

export function setView(path: string, view: View) {
  try {
    localStorage.setItem(getKey(path), view)
  } catch {
    // It is blocked or full, and the app works without it
  }
}

export function getView(path: string): View {
  try {
    const view = localStorage.getItem(getKey(path))
    return view === "collage" ? view : "list"
  } catch {
    return "list"
  }
}

function subscribe(onChange: () => void) {
  // The back button can show a page as it was when the reader left it
  addEventListener("pageshow", onChange)
  addEventListener("storage", onChange)
  return () => {
    removeEventListener("pageshow", onChange)
    removeEventListener("storage", onChange)
  }
}

export function useView(path: string): View {
  return useSyncExternalStore(
    subscribe,
    () => getView(path),
    () => "list",
  )
}

export function withView(href: string, view: View) {
  const [page, hash] = href.split("#")
  return `${page}${page.includes("?") ? "&" : "?"}view=${view}${hash ? `#${hash}` : ""}`
}
