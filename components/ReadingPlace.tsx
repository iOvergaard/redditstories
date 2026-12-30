"use client"

import {
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useSyncExternalStore,
} from "react"
import Link from "next/link"
import { getPlace, setPlace, usePlace, type Place } from "@/lib/place"

type Props = {
  path: string
  /** The address of this page, which is the same as the path for the first one */
  page: string
  /** The address of the next page */
  next?: string
  /** How many stories there are, when they have numbers */
  total?: number
}

function subscribe(onChange: () => void) {
  window.addEventListener("hashchange", onChange)
  return () => window.removeEventListener("hashchange", onChange)
}

const getStory = (href = "") => Number(href.split("#story-")[1])
const getIndex = (href: string) =>
  [...document.querySelectorAll("article[id]")].findIndex(
    ({ id }) => id === href.split("#")[1],
  )
const getPage = (href: string) =>
  Number(/pageCursor=(\d+)/.exec(href)?.[1] ?? 1)

/** Remembers which story the reader is at, see lib/place.ts */
export default function ReadingPlace({ path, page, next, total }: Props) {
  const place = usePlace(path)
  // Next.js changes the address after it renders the page, so reading it directly
  // gives that of the previous page. React checks this again when it has changed.
  const hash = useSyncExternalStore(
    subscribe,
    () => location.hash,
    () => "",
  )

  // Opening a page that the reader had before, such as from a bookmark or a saved
  // copy, should not lose the place, unless the address names a story or says to
  // start again
  const isBehind = (place: Place, hash: string) =>
    !hash &&
    (total
      ? getPage(place.href) >= getPage(page)
      : page === path || place.href.split("#")[0] === page)

  // The address leads to the start of the story, so go on to the line
  useLayoutEffect(() => {
    let place = getPlace(path)
    // The reader went back without reading the next page
    if (hash && place?.previous?.href === page + hash) {
      place = place.previous
      setPlace(path, place)
    }
    const { href, line } = place ?? {}
    if (!hash || !line || href !== page + hash) {
      return
    }
    // After Next.js has scrolled to the story, and before the reader sees it
    const frame = requestAnimationFrame(() => {
      const story = document.getElementById(hash.slice(1))
      const { top, height } = story?.getBoundingClientRect() ?? new DOMRect()
      // Otherwise the browser went to the line itself, or the reader is reading
      if (Math.abs(top) < 50) {
        scrollBy(0, top + line * height - innerHeight / 4)
      }
    })
    return () => cancelAnimationFrame(frame)
  }, [path, page, hash])

  /** Tapping on "Start again" or a wrong number should not lose the place for good */
  const findSkipped = (old: Place | null, href: string): Place | undefined => {
    if (!old) {
      return undefined
    }
    const isHere = (place: Place) => place.href.split("#")[0] === page
    const { skipped } = old
    if (skipped && isHere(skipped)) {
      // Until the reader is there again
      return getIndex(href) < getIndex(skipped.href) ? skipped : undefined
    }
    if (!isHere(old) && old.next === page) {
      return undefined
    }
    const isJump = !isHere(old) || getIndex(href) < getIndex(old.href) - 2
    return isJump && !skipped
      ? { ...old, previous: undefined, skipped: undefined }
      : skipped
  }

  const save = (story: Element, line: number, previous?: Place) => {
    const href = `${page}#${story.id}`
    // The back button and a reload go to the story that the address names. With its
    // own state, Next.js leaves this alone. Otherwise it stops opening a page that
    // the reader has just tapped on.
    history.replaceState(history.state, "", href)
    setPlace(path, {
      href,
      line,
      title: story.querySelector("h2")?.textContent ?? "",
      position: total
        ? `story ${getStory(href).toLocaleString("en")} of ${total.toLocaleString("en")}`
        : undefined,
      next,
      previous,
      skipped: findSkipped(getPlace(path), href),
    })
  }

  // Who goes on to the next page has finished the previous one, so do not wait until
  // the reader scrolls
  const arrive = useEffectEvent(() => {
    const story = document.querySelector("article[id]")
    const old = getPlace(path)
    const isFirst = !location.hash || location.hash === `#${story?.id}`
    if (story && old?.next === page && isFirst) {
      save(story, 0, old)
    }
  })

  const remember = useEffectEvent(
    (story: Element, start: number, oldHash?: string) => {
      const old = getPlace(path)
      if (old && isBehind(old, location.hash)) {
        return
      }

      const href = `${page}#${story.id}`
      const { top, height } = story.getBoundingClientRect()
      const line = (innerHeight / 4 - top) / height
      // The reader goes to the top of the page to save it
      const isAtTop = scrollY < innerHeight / 2
      const isNamed = location.hash === `#${story.id}`

      if (isNamed && old?.href === href) {
        const moved = Math.abs(line - (old.line ?? 0)) * height
        if (!isAtTop && moved > 20) {
          setPlace(path, { ...old, line, next, previous: undefined })
        }
        return
      }

      // An old link or a wrong number should not lose a later place, so wait until
      // the reader is reading there
      const isReading = !isAtTop && Math.abs(scrollY - start) > innerHeight / 2
      const isLater = !old || (!!total && getStory(href) > getStory(old.href))
      const isOpened = isNamed && isLater && location.hash !== oldHash
      if (!isReading && !isOpened) {
        return
      }

      // Going back without reading here returns to the old place
      save(story, line, isReading ? undefined : (old ?? undefined))
    },
  )

  // Right away, as the reader can close the app as soon as the page shows
  useLayoutEffect(() => arrive(), [path, page])

  useEffect(() => {
    // Where the address leads to
    const named = document.getElementById(location.hash.slice(1))
    let start = named ? named.getBoundingClientRect().top + scrollY : 0
    let known = getPlace(path)?.href
    let oldHash: string | undefined
    let previous: Element | null | undefined
    let remembered = ""
    const timer = setInterval(() => {
      // The reader went on in another tab, so only touching this one is not reading
      const current = getPlace(path)?.href
      if (current !== known) {
        known = current
        start = scrollY
        oldHash = location.hash
      }
      // The story that is a quarter of the screen from the top
      const story = document
        .elementFromPoint(innerWidth / 2, innerHeight / 4)
        ?.closest("article[id]")
      // Seen twice, so the reader does not just scroll past it. Then only after
      // scrolling, or a tab that is left open undoes what is read in another.
      const seen = `${story?.id} ${scrollY}`
      if (story && story === previous && seen !== remembered) {
        remember(story, start, oldHash)
        remembered = seen
        known = getPlace(path)?.href
      }
      previous = story
    }, 1500)
    return () => clearInterval(timer)
  }, [path, page])

  return (
    place &&
    isBehind(place, hash) && (
      <p style={{ textAlign: "center" }}>
        <Link
          href={place.href}
          prefetch={false}
          onClick={event => {
            // Next.js does not tell when only the story in the address changes
            const [placePage, story] = place.href.split("#")
            if (placePage === page) {
              event.preventDefault()
              location.hash = story
            }
          }}
        >
          Continue at {place.position && `${place.position}, `}“{place.title}”
        </Link>
      </p>
    )
  )
}
