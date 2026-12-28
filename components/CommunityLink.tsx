import Link from "next/link"
import LinkArrow from "@/components/LinkArrow"

type Props = {
  name: string
  /** A place in the community, instead of its first page */
  href?: string
  children: React.ReactNode
}

/**
 * Next.js downloads the pages behind all visible links in advance, which was half
 * a megabyte for the home page. So wait for a tap, and show that it is loading.
 */
export default function CommunityLink({ name, href, children }: Props) {
  return (
    <Link href={href ?? `/c/${name}`} prefetch={false}>
      {children} <LinkArrow />
    </Link>
  )
}
