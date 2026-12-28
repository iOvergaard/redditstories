"use client"

import { useState } from "react"

type Props = {
  href: string
}

/**
 * Sends the address of a story to another device. Opening it there remembers the
 * place on that device as well.
 */
export default function SendPlace({ href }: Props) {
  const [status, setStatus] = useState("")

  const send = async () => {
    const url = new URL(href, location.href).href
    try {
      if (navigator.share) {
        await navigator.share({ url })
      } else {
        await navigator.clipboard.writeText(url)
        setStatus("Link copied")
      }
    } catch (error) {
      // The reader can also change their mind
      if (!(error instanceof DOMException && error.name === "AbortError")) {
        setStatus("Could not be sent")
      }
    }
  }

  return (
    <button onClick={send} aria-live="polite">
      {status || "Send to another device"}
    </button>
  )
}
