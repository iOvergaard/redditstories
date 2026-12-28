import { useSyncExternalStore } from "react"

/**
 * Remembers where the reader stopped in an archive. Those get no new stories, so
 * they would start with the same ones every time. It only leaves the phone when the
 * reader sends it to another device.
 */
export type Place = {
  /** The page and the story on it */
  href: string
  title: string
  /** Like "story 312 of 1,015", which the reader can enter on another device */
  position?: string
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

// Components on the page that show a place
const listeners = new Set<() => void>()

export function setPlace(path: string, place: Place) {
  try {
    localStorage.setItem(getKey(path), JSON.stringify(place))
  } catch {
    // It is blocked or full, and reading works without it
  }
  listeners.forEach(onChange => onChange())
}

export function forgetPlace(path: string) {
  try {
    localStorage.removeItem(getKey(path))
  } catch {
    // Then there is nothing to forget
  }
  listeners.forEach(onChange => onChange())
}

function subscribe(onChange: () => void) {
  listeners.add(onChange)
  // The back button can show a page as it was when the reader left it
  window.addEventListener("pageshow", onChange)
  return () => {
    listeners.delete(onChange)
    window.removeEventListener("pageshow", onChange)
  }
}

export function usePlace(path: string): Place | null {
  const place = useSyncExternalStore(
    subscribe,
    () => read(path),
    () => null,
  )
  return JSON.parse(place ?? "null")
}
