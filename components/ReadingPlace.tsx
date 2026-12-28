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

    // The browser is about to scroll to the story that the address names
    let isScrolling = !!location.hash
    let timer: ReturnType<typeof setTimeout>
    const observer = new IntersectionObserver(
      entries => {
        clearTimeout(timer)
        const story = entries.find(entry => entry.isIntersecting)?.target
        if (story && !isScrolling) {
          // Not when the reader only passes it, such as on the way to a button
          timer = setTimeout(
            setPlace,
            3000,
            path,
            `${page}#${story.id}`,
            story.querySelector("h2")?.textContent ?? "",
          )
        }
        isScrolling = false
      },
      // The story that is a quarter of the screen from the top
      { rootMargin: "-25% 0px -75%" },
    )
    document
      .querySelectorAll("article[id]")
      .forEach(story => observer.observe(story))
    return () => {
      clearTimeout(timer)
      observer.disconnect()
    }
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
