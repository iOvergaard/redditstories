"use client"

import Link from "next/link"
import LinkArrow from "@/components/LinkArrow"
import { usePrepare } from "@/lib/prepare"
import { useView, withView } from "@/lib/view"

type Props = {
  name: string
  /** A place in the community, instead of its first page */
  href?: string | null
  /** Gets new stories, and the server only looks for those after someone asks */
  isLive?: boolean
  children: React.ReactNode
}

/**
 * Next.js downloads the pages behind all visible links in advance, which was half
 * a megabyte for the home page. So wait for a tap, and show that it is loading.
 */
export default function CommunityLink({
  name,
  href,
  isLive = false,
  children,
}: Props) {
  const path = `/c/${name}`
  const view = useView(path)
  const address = href ?? (view === "collage" ? withView(path, view) : path)
  const ref = usePrepare(address, isLive)
  return (
    <Link href={address} ref={ref} prefetch={false}>
      {children} <LinkArrow />
    </Link>
  )
}
