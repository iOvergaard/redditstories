import "server-only"

import { notFound } from "next/navigation"

/** Reads the name of a community, or a cursor, from the path */
export function decodeSlug(slug: string) {
  try {
    return decodeURIComponent(slug)
  } catch {
    // Like /c/%25
    notFound()
  }
}
