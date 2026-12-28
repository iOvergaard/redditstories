import { useSyncExternalStore } from "react"

/**
 * Remembers where the reader stopped in an archive. Those get no new stories, so
 * they would start with the same ones every time. It never leaves the phone.
 */
export type Place = {
  /** The page and the story on it */
  href: string
  title: string
}

const getKey = (path: string) => `place:${path}`

function read(path: string) {
  try {
    return localStorage.getItem(getKey(path))
  } catch {
    // The browser can be set to block this
    return null
  }
}

export function getPlace(path: string): Place | null {
  return JSON.parse(read(path) ?? "null")
}

export function setPlace(path: string, href: string, title: string) {
  const place: Place = { href, title }
  try {
    localStorage.setItem(getKey(path), JSON.stringify(place))
  } catch {
    // It is blocked or full, and reading works without it
  }
}

export function forgetPlace(path: string) {
  try {
    localStorage.removeItem(getKey(path))
  } catch {
    // Then there is nothing to forget
  }
}

// The back button can show a page as it was when the reader left it
function subscribe(onChange: () => void) {
  window.addEventListener("pageshow", onChange)
  return () => window.removeEventListener("pageshow", onChange)
}

export function usePlace(path: string): Place | null {
  const place = useSyncExternalStore(
    subscribe,
    () => read(path),
    () => null,
  )
  return JSON.parse(place ?? "null")
}
