import { useSyncExternalStore } from "react"
import { getPlace } from "@/lib/place"

/**
 * Saves communities on the phone. Each one has its own cache with everything that
 * its pages need, so it keeps working after an update of the app and is easy to
 * remove. The service worker in public/sw.js reads from these caches.
 */
const prefix = "saved:"
const infoKey = "/saved-info"
const maxPages = 4

// Seconds to wait before each new attempt when a download fails
const retryAfter = [1, 3, 9]

export type SavedCommunity = {
  path: string
  /** The page to open, which is not always the first one */
  start?: string
  stories: number
  bytes: number
  savedAt: number
}

const isFull = (error: unknown) =>
  error instanceof Error && error.name === "QuotaExceededError"

class Refused extends Error {}
class NotFound extends Refused {}

export async function getSaved(): Promise<SavedCommunity[]> {
  const names = (await caches.keys()).filter(name => name.startsWith(prefix))
  const saved = await Promise.all(
    names.map(async (name): Promise<SavedCommunity[]> => {
      const cache = await caches.open(name)
      const response = await cache.match(infoKey)
      if (!response) {
        // It is not complete. Nobody is saving it anymore after an hour.
        if (Date.now() - Number(name.split(":").pop()) > 3600_000) {
          await caches.delete(name)
        }
        return []
      }
      const info: SavedCommunity = await response.json()
      const place = getPlace(info.path)
      const isSaved = place && (await cache.match(place.href))
      return [isSaved ? { ...info, start: place.href } : info]
    }),
  )
  return saved.flat().sort((a, b) => b.savedAt - a.savedAt)
}

/** Removes all copies of a community, or only those from before this one */
export async function removeSaved(path: string, before?: string) {
  const names = await caches.keys()
  await Promise.all(
    names
      // Another tab can be saving a newer one
      .filter(
        name =>
          name.startsWith(`${prefix}${path}:`) && (!before || name < before),
      )
      .map(name => caches.delete(name)),
  )
}

/** Downloads a file, and tries again when the connection or the server fails */
async function download(url: string, attempt = 0) {
  try {
    const response = await fetch(url, {
      // The name of scripts and styles changes with their content
      cache: url.startsWith("/_next/static/") ? "default" : "no-store",
      // Without this, images come as PNG and JPEG, which are up to twice as large
      headers: { Accept: "image/avif,image/webp,*/*" },
      // Always the list, also for who last chose the collage
      credentials: "omit",
      signal: AbortSignal.timeout(60_000),
    })
    if (!response.ok) {
      const Failure = response.status === 404 ? NotFound : Refused
      throw new Failure(
        `Request for ${url} failed with status ${response.status}`,
      )
    }
    // Read all of it, as the connection can also fail halfway
    const { size } = await response.clone().blob()
    return { response, size }
  } catch (error) {
    if (error instanceof NotFound || attempt === retryAfter.length) {
      throw error
    }
    await new Promise(resolve =>
      setTimeout(resolve, retryAfter[attempt] * 1000),
    )
    return download(url, attempt + 1)
  }
}

type Status = { text: string; isSaving?: boolean; hasFailed?: boolean }

// Saving goes on while the reader opens another page, where the button has to know it
const statuses = new Map<string, Status>()
const listeners = new Set<() => void>()

function setStatus(path: string, status: Status) {
  statuses.set(path, status)
  listeners.forEach(onChange => onChange())
}

function subscribe(onChange: () => void) {
  listeners.add(onChange)
  return () => {
    listeners.delete(onChange)
  }
}

const noStatus: Status = { text: "" }

export function useSaveStatus(path: string) {
  return useSyncExternalStore(
    subscribe,
    () => statuses.get(path) ?? noStatus,
    () => noStatus,
  )
}

/** Describes what is being saved now */
export function useSaving() {
  return useSyncExternalStore(
    subscribe,
    () =>
      [...statuses]
        .filter(([, { isSaving }]) => isSaving)
        .map(([path, { text }]) => `${path.replace("/c/", "")}: ${text}`)
        .join(", "),
    () => "",
  )
}

/** The reader has seen how it ended */
export function clearStatus(path: string) {
  if (!statuses.get(path)?.isSaving) {
    statuses.delete(path)
  }
}

export async function saveCommunity(path: string) {
  setStatus(path, { text: "Saving…", isSaving: true })
  try {
    const missing = await downloadCommunity(path)
    const pictures = missing === 1 ? "one picture" : `${missing} pictures`
    setStatus(path, {
      text: missing
        ? `Saved without ${pictures}, as the connection was lost`
        : "Saved for offline",
    })
  } catch (error) {
    console.error("Could not save", path, error)
    const reason = isFull(error)
      ? "There is no room to save it"
      : error instanceof Refused
        ? "Could not be saved"
        : "The connection was lost"
    const saved = await getSaved().catch(() => [])
    const hasOlder = saved.some(community => community.path === path)
    setStatus(path, {
      text: hasOlder ? `${reason}. The older copy is still there.` : reason,
      hasFailed: true,
    })
  }
}

/** Returns how many pictures are missing that could be there another time */
async function downloadCommunity(path: string) {
  await navigator.serviceWorker.register("/sw.js")
  // Ask the browser not to remove this when it needs space
  await navigator.storage?.persist?.()

  const name = `${prefix}${path}:${Date.now()}`
  const cache = await caches.open(name)
  // Save what the reader has not read yet
  const start = getPlace(path)?.href.split("#")[0] ?? path
  let stories = 0
  let bytes = 0
  let missing = 0

  async function save(url: string, key = url) {
    const { response, size } = await download(url)
    await cache.put(key, response.clone())
    bytes += size
    return response
  }

  async function savePage(url: string) {
    const html = await (await save(url)).text()

    // Scripts and styles, also those that are only named in a script
    const files = new Set(html.match(/\/_next\/static\/[^"'\\\s)]+/g))
    await Promise.all(
      [...files].map(async file => {
        const existing = await caches.match(file)
        if (existing) {
          return cache.put(file, existing)
        }
        await save(file).catch(error => {
          // The text of a story can look like the name of a file
          if (!(error instanceof NotFound)) {
            throw error
          }
        })
      }),
    )

    return new DOMParser().parseFromString(html, "text/html")
  }

  try {
    let next: string | null | undefined = start
    for (let page = 1; next && page <= maxPages; page++) {
      setStatus(path, { text: `Saving page ${page}…`, isSaving: true })
      const html: Document = await savePage(next)
      stories += html.querySelectorAll("article article").length

      // A few at a time, so that each one finishes soon on a slow connection. The
      // stories are still worth reading when an image is missing.
      const images = [...html.querySelectorAll('img[src^="/_next/image"]')]
      while (images.length) {
        const results = await Promise.allSettled(
          images.splice(0, 8).map(image => {
            const url = new URL(image.getAttribute("src")!, location.origin)
            const original = url.searchParams.get("url")!
            const key = `/_next/image?${new URLSearchParams({ url: original })}`
            return save(`${key}&w=828&q=75`, key)
          }),
        )
        for (const result of results) {
          if (result.status === "rejected") {
            if (isFull(result.reason)) {
              throw result.reason
            }
            // The others are gone, or the server can not read them
            missing += result.reason instanceof Refused ? 0 : 1
          }
        }
      }

      next = html
        .querySelector('main > article > footer a[href*="?pageCursor="]')
        ?.getAttribute("href")
    }

    // The app starts at the first, and the service worker shows the second for
    // pages that are not saved
    await savePage("/")
    await savePage("/saved")

    const savedAt = Date.now()
    const info: SavedCommunity = { path, start, stories, bytes, savedAt }
    await cache.put(infoKey, Response.json(info))
    await removeSaved(path, name)
    return missing
  } catch (error) {
    await caches.delete(name)
    throw error
  }
}
