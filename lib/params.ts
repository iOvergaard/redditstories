import "server-only"

import { notFound } from "next/navigation"

/** Reads the name of a community from the path */
export function getName(slug: string) {
  try {
    return decodeURIComponent(slug)
  } catch {
    // Like /c/%25
    notFound()
  }
}
