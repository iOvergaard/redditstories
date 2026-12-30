"use client"

import Link, { useLinkStatus } from "next/link"
import styles from "./Controls.module.css"
import Icon from "@/components/Icon"
import InlineScript from "@/components/InlineScript"
import { usePlace } from "@/lib/place"
import { asList, setView, useView, viewScript } from "@/lib/view"

type Props = {
  path: string
  cursor?: string
  isCollage?: boolean
}

/** Switches between the stories and the pictures on a page, and remembers it */
export default function ViewLink({ path, cursor, isCollage }: Props) {
  const place = usePlace(path)
  const view = useView(path)
  const page = cursor ? `${path}?pageCursor=${cursor}` : path

  let href = `${path}?view=collage${cursor ? `&pageCursor=${cursor}` : ""}`
  if (isCollage) {
    // Someone who only had a look at the pictures goes on at the same line, and did
    // not finish the previous page, see ReadingPlace
    const isHere = place?.href.split("#")[0] === page
    const isNext = place?.next === page
    href = isHere ? place!.href : isNext ? `${page}#top` : page
    // Without the scripts, a tap is not remembered
    if (!view && !cursor) {
      href = path + asList
    }
  }

  const label = isCollage ? "Show as a list" : "Show as a collage"
  return (
    <>
      {!isCollage && !cursor && <InlineScript html={viewScript} />}
      <Link
        href={href}
        prefetch={false}
        onClick={() => setView(path, isCollage ? "list" : "collage")}
        className={styles.control}
        aria-label={label}
        title={label}
      >
        <ViewIcon name={isCollage ? "list" : "collage"} />
      </Link>
    </>
  )
}

/** Shows that the page behind the link around it is loading */
function ViewIcon({ name }: { name: "list" | "collage" }) {
  const { pending } = useLinkStatus()
  return pending ? "…" : <Icon name={name} />
}
