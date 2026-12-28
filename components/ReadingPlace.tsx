"use client"

import { useEffect, useSyncExternalStore } from "react"
import Link from "next/link"
import { setPlace, usePlace } from "@/lib/place"

type Props = {
  path: string
  /** The address of this page, which is the same as the path for the first one */
  page: string
  /** How many stories there are, when they have numbers */
  total?: number
}

function subscribe(onChange: () => void) {
  window.addEventListener("hashchange", onChange)
  return () => window.removeEventListener("hashchange", onChange)
}

/** Remembers which story the reader is at, see lib/place.ts */
export default function ReadingPlace({ path, page, total }: Props) {
  const place = usePlace(path)
  // Next.js changes the address after it renders the page, so reading it directly
  // gives that of the previous page. React checks this again when it has changed.
  const hash = useSyncExternalStore(
    subscribe,
    () => location.hash,
    () => "",
  )
  // Opening the first page, such as from a bookmark, should not lose the place,
  // unless the address names a story or says to start again
  const isElsewhere =
    page === path && !!place && !place.href.startsWith(`${path}#`) && !hash

  useEffect(() => {
    if (isElsewhere) {
      return
    }

    let previous: Element | null | undefined
    let remembered: Element | undefined
    const timer = setInterval(() => {
      // The story that is a quarter of the screen from the top. The reader goes to
      // the top of the page to save it, which should not lose the place.
      const story =
        scrollY > innerHeight / 2
          ? document
              .elementFromPoint(innerWidth / 2, innerHeight / 4)
              ?.closest("article[id]")
          : null
      // Seen twice, so the reader does not just scroll past it
      if (story && story === previous && story !== remembered) {
        const number = Number(story.id.replace("story-", ""))
        setPlace(path, {
          href: `${page}#${story.id}`,
          title: story.querySelector("h2")?.textContent ?? "",
          position: total
            ? `story ${number.toLocaleString("en")} of ${total.toLocaleString("en")}`
            : undefined,
        })
        remembered = story
      }
      previous = story
    }, 1500)
    return () => clearInterval(timer)
  }, [path, page, total, isElsewhere])

  return (
    isElsewhere && (
      <p style={{ textAlign: "center" }}>
        <Link href={place.href} prefetch={false}>
          Continue at {place.position && `${place.position}, `}“{place.title}”
        </Link>
      </p>
    )
  )
}
