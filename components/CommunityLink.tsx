"use client"

import Link, { useLinkStatus } from "next/link"

type Props = {
  name: string
  children: React.ReactNode
}

function Arrow() {
  const { pending } = useLinkStatus()
  return pending ? "…" : "→"
}

/**
 * Next.js downloads the pages behind all visible links in advance, which was half
 * a megabyte for the home page. So wait for a tap, and show that it is loading.
 */
export default function CommunityLink({ name, children }: Props) {
  return (
    <Link href={`/c/${name}`} prefetch={false}>
      {children} <Arrow />
    </Link>
  )
}
