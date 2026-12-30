"use client"

import { useEffect, useRef } from "react"
import Link from "next/link"
import LinkArrow from "@/components/LinkArrow"

type Props = {
  href: string
}

/**
 * The next page is rarely cached, and then Lemmy can take seconds to answer. So
 * let the server make it when the reader comes close to the link. HEAD leaves out
 * the contents of the page, so the phone downloads nothing.
 */
export default function NextPageLink({ href }: Props) {
  const ref = useRef<HTMLAnchorElement>(null)

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([{ isIntersecting }]) => {
        if (isIntersecting) {
          observer.disconnect()
          fetch(href, {
            method: "HEAD",
            cache: "no-store",
            // Only a tap chooses the list or the collage, see lib/view.ts
            credentials: "omit",
          }).catch(() => {})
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
    <Link href={href} ref={ref} prefetch={false}>
      Next page <LinkArrow />
    </Link>
  )
}
