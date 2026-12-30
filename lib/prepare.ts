import { useEffect, useRef } from "react"

// One at a time, as Lemmy refuses some when it gets many at once
let queue: Promise<unknown> = Promise.resolve()

/**
 * Lets the server make a page when the reader comes close to the link to it, as Lemmy
 * can take seconds to answer. HEAD leaves out the contents, so the phone downloads
 * nothing.
 */
export function usePrepare(href: string, isNeeded = true, distance = 0) {
  const ref = useRef<HTMLAnchorElement>(null)

  useEffect(() => {
    if (!isNeeded) {
      return
    }
    const observer = new IntersectionObserver(
      ([{ isIntersecting }]) => {
        if (isIntersecting) {
          observer.disconnect()
          queue = queue
            .then(
              () =>
                // Not when the reader has left the page
                ref.current &&
                fetch(href, {
                  method: "HEAD",
                  cache: "no-store",
                  // Only a tap chooses the list or the collage, see lib/view.ts
                  credentials: "omit",
                }),
            )
            .catch(() => {})
        }
      },
      { rootMargin: `0px 0px ${distance}px` },
    )
    observer.observe(ref.current!)
    return () => observer.disconnect()
  }, [href, isNeeded, distance])

  return ref
}
