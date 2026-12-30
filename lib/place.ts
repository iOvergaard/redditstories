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
  /** How much of the story was above the reader, from 0 to 1 */
  line?: number
  /** Like "story 312 of 1,015", which the reader can enter on another device */
  position?: string
  /** The page that comes after this one */
  next?: string
  /** Where the reader went on from, until the reader is reading here */
  previous?: Place
  /** Where the reader was before jumping to here, which can be a mistake */
  skipped?: Place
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

function parse(json: string | null): Place | null {
  try {
    const place = JSON.parse(json ?? "null")
    return typeof place?.href === "string" ? place : null
  } catch {
    // It is damaged, and the reader can not repair it
    return null
  }
}

export function getPlace(path: string) {
  return parse(read(path))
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

function subscribe(onChange: () => void) {
  listeners.add(onChange)
  // The back button can show a page as it was when the reader left it
  window.addEventListener("pageshow", onChange)
  // The reader went on in another tab
  window.addEventListener("storage", onChange)
  return () => {
    listeners.delete(onChange)
    window.removeEventListener("pageshow", onChange)
    window.removeEventListener("storage", onChange)
  }
}

export function usePlace(path: string): Place | null {
  const place = useSyncExternalStore(
    subscribe,
    () => read(path),
    () => null,
  )
  return parse(place)
}
