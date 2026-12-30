"use client"

import Link from "next/link"
import LinkArrow from "@/components/LinkArrow"
import { usePrepare } from "@/lib/prepare"

type Props = {
  href: string
}

export default function NextPageLink({ href }: Props) {
  // The next page is rarely cached, so start about five screens before the link
  const ref = usePrepare(href, true, 4000)
  return (
    // Next.js would download the page twice after a tap
    <Link href={href} ref={ref} prefetch={false}>
      Next page <LinkArrow />
    </Link>
  )
}
