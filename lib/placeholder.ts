import "server-only"

import { getPlaiceholder } from "plaiceholder"

/** Fails when the image is gone */
export async function getPlaceholder(src: string) {
  // Even thumbnails can be many megabytes, so ask Lemmy for a small version
  const url = src.includes("?") ? src : `${src}?format=webp&thumbnail=256`
  // One slow image should not hold up the page until Vercel stops it
  const response = await fetch(url, { signal: AbortSignal.timeout(5000) })
  if (!response.ok) {
    throw new Error(`Request for image failed with status ${response.status}`)
  }

  const file = Buffer.from(await response.arrayBuffer())
  const { base64, metadata } = await getPlaiceholder(file)
  return {
    blurDataURL: base64,
    aspectRatio: metadata.width / metadata.height,
  }
}
