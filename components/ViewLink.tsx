"use client"

import Link, { useLinkStatus } from "next/link"
import styles from "./Controls.module.css"
import Icon from "@/components/Icon"
import { usePlace } from "@/lib/place"

type Props = {
  path: string
  cursor?: string
  isCollage?: boolean
}

/** Switches between the stories and the pictures on a page */
export default function ViewLink({ path, cursor, isCollage }: Props) {
  const place = usePlace(path)
  const page = cursor ? `${path}?pageCursor=${cursor}` : path

  let href = `${path}?view=collage${cursor ? `&pageCursor=${cursor}` : ""}`
  if (isCollage) {
    // Someone who only had a look at the pictures goes on at the same line, and did
    // not finish the previous page, see ReadingPlace
    const isHere = place?.href.split("#")[0] === page
    const isNext = place?.next === page
    href = isHere ? place!.href : isNext ? `${page}#top` : page
  }

  const label = isCollage ? "Show as a list" : "Show as a collage"
  return (
    <Link
      href={href}
      prefetch={false}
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
