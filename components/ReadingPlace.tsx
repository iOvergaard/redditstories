"use client"

import { useEffect } from "react"
import Link from "next/link"
import { setPlace, usePlace } from "@/lib/place"

type Props = {
  path: string
  /** The address of this page, which is the same as the path for the first one */
  page: string
}

/** Remembers which story the reader is at, see lib/place.ts */
export default function ReadingPlace({ path, page }: Props) {
  const place = usePlace(path)
  // Opening the first page, such as from a bookmark, should not lose the place
  const isElsewhere =
    page === path && !!place && !place.href.startsWith(`${path}#`)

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
        setPlace(
          path,
          `${page}#${story.id}`,
          story.querySelector("h2")?.textContent ?? "",
        )
        remembered = story
      }
      previous = story
    }, 1500)
    return () => clearInterval(timer)
  }, [path, page, isElsewhere])

  return (
    isElsewhere && (
      <p style={{ textAlign: "center" }}>
        <Link href={place.href} prefetch={false}>
          Continue at “{place.title}”
        </Link>
      </p>
    )
  )
}
