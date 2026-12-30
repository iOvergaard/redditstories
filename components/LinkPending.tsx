"use client"

import { useLinkStatus } from "next/link"

/** Shows that the page behind the link around it is loading, after its text */
export default function LinkPending() {
  const { pending } = useLinkStatus()
  return pending && " …"
}
