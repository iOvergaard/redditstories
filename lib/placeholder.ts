import "server-only"

import { unstable_cache } from "next/cache"
import { getPlaiceholder } from "plaiceholder"

/**
 * Makes a blurry preview of an image, and fails when the image is gone. Images do not
 * change, so this asks for each one at most once a day.
 */
export const getPlaceholder = unstable_cache(
  async (src: string) => {
    // Even thumbnails can be many megabytes, so ask Lemmy for a small version
    const url = src.includes("?") ? src : `${src}?format=webp&thumbnail=256`
    // One slow image should not hold up the page until Vercel stops it
    const response = await fetch(url, {
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    })
    if (!response.ok) {
      throw new Error(`Request for image failed with status ${response.status}`)
    }

    const file = Buffer.from(await response.arrayBuffer())
    const { base64, metadata } = await getPlaiceholder(file)
    return {
      blurDataURL: base64,
      aspectRatio: metadata.width / metadata.height,
    }
  },
  ["placeholder"],
  { revalidate: 86_400 },
)
