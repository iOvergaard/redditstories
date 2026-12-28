"use client"

import { useLinkStatus } from "next/link"

/** Shows that the page behind the link around it is loading */
export default function LinkArrow() {
  const { pending } = useLinkStatus()
  return pending ? "…" : "→"
}
