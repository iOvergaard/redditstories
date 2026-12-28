"use client"

import { useEffect, useRef } from "react"
import Link from "next/link"
import LinkArrow from "@/components/LinkArrow"
import { getPlace, setPlace } from "@/lib/place"

type Props = {
  path: string
  /** The address of this page */
  page: string
  href: string
}

/**
 * The next page is rarely cached, and then Lemmy can take seconds to answer. So
 * let the server make it when the reader comes close to the link. HEAD leaves out
 * the contents of the page, so the phone downloads nothing.
 */
export default function NextPageLink({ path, page, href }: Props) {
  const ref = useRef<HTMLAnchorElement>(null)

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([{ isIntersecting }]) => {
        if (isIntersecting) {
          observer.disconnect()
          fetch(href, { method: "HEAD", cache: "no-store" }).catch(() => {})
        }
      },
      // About five screens before the link
      { rootMargin: "0px 0px 4000px" },
    )
    observer.observe(ref.current!)
    return () => observer.disconnect()
  }, [href])

  return (
    // Next.js would download the page twice after a tap
    <Link
      href={href}
      ref={ref}
      prefetch={false}
      onClick={() => {
        // Only archives have a place. When it is on another page, the reader is
        // just looking around here.
        const place = getPlace(path)
        if (place?.href.split("#")[0] === page) {
          setPlace(path, { ...place, next: href })
        }
      }}
    >
      Next page <LinkArrow />
    </Link>
  )
}
