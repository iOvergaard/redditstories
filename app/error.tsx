"use client" // Error components must be Client Components

import Link from "next/link"
import { useEffect, useTransition } from "react"
import styles from "./Error.module.css"

export default function Error({
  error,
  retry,
}: {
  error: unknown
  retry: () => void
}) {
  const [isRetrying, startTransition] = useTransition()

  useEffect(() => {
    // Log the error to an error reporting service
    console.error(error)
  }, [error])

  return (
    <>
      <Link href="/" prefetch={false}>
        <h1 className={styles.title}>Something went wrong!</h1>
      </Link>
      {/* The message of the error itself is not readable in production */}
      <p className={styles.text}>
        The stories could not be loaded. Lemmy may be busy right now.
      </p>
      <button
        disabled={isRetrying}
        onClick={
          // Fetches the page again, which reset() does not
          () => startTransition(() => retry())
        }
      >
        {isRetrying ? "Trying again…" : "Try again"}
      </button>
    </>
  )
}
