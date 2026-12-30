"use client"

import { useEffect } from "react"
import Link, { useLinkStatus } from "next/link"
import { useRouter } from "next/navigation"
import styles from "./Controls.module.css"
import Icon from "@/components/Icon"
import { usePlace } from "@/lib/place"
import { getView, setView, withView, type View } from "@/lib/view"

type Props = {
  path: string
  cursor?: string
  isCollage?: boolean
}

/** Switches between the stories and the pictures on a page */
export default function ViewLink({ path, cursor, isCollage }: Props) {
  const router = useRouter()
  const place = usePlace(path)
  const page = cursor ? `${path}?pageCursor=${cursor}` : path
  const shown = isCollage ? "collage" : "list"

  // Also after a refresh, which shows the same page again
  useEffect(() => {
    // Someone sent or saved the address of a story
    if (isCollage && location.hash.startsWith("#story-")) {
      router.replace(withView(page + location.hash, "list"))
      return
    }
    const url = new URL(location.href)
    const view = url.searchParams.get("view")
    if (view) {
      setView(path, view as View)
      url.searchParams.delete("view")
      // A browser that blocks cookies needs it for a reload
      if (navigator.cookieEnabled) {
        // With the state of Next.js, it leaves this alone
        history.replaceState(history.state, "", url)
      }
      return
    }
    // The browser kept the page from before the reader switched
    const [{ type }] = performance.getEntriesByType(
      "navigation",
    ) as PerformanceNavigationTiming[]
    if (type === "back_forward" && getView(path) !== shown) {
      location.reload()
    }
  })

  // Someone who only had a look at the pictures goes on at the same line, and did
  // not finish the previous page, see ReadingPlace
  const isHere = place?.href.split("#")[0] === page
  const isNext = place?.next === page
  const list = isHere ? place!.href : isNext ? `${page}#top` : page

  const label = isCollage ? "Show as a list" : "Show as a collage"
  return (
    <Link
      href={isCollage ? withView(list, "list") : withView(page, "collage")}
      prefetch={false}
      // It is the same page, so the back button and Esc leave it
      replace
      className={styles.control}
      aria-label={label}
      title={label}
    >
      <ViewIcon name={isCollage ? "list" : "collage"} />
    </Link>
  )
}

/** Shows that the page behind the link around it is loading */
function ViewIcon({ name }: { name: "list" | "collage" }) {
  const { pending } = useLinkStatus()
  return pending ? "…" : <Icon name={name} />
}
