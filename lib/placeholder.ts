import "server-only"

import sharp from "sharp"
import { makeCopy } from "@/lib/copy"
import { keep } from "@/lib/keep"
import type { Image } from "@/lib/lemmy"

async function describe(file: Buffer) {
  const image = sharp(file)
  const { width, height } = await image.metadata()
  const blur = await image
    .resize(4, 4, { fit: "inside" })
    // Such a small one looks dull otherwise
    .modulate({ brightness: 1, saturation: 1.2 })
    .normalise()
    .png()
    .toBuffer()
  return {
    blurDataURL: `data:image/png;base64,${blur.toString("base64")}`,
    aspectRatio: width / height,
  }
}

/**
 * Makes a blurry preview of an image, and fails when the image is gone. Images do not
 * change, so this asks for each one at most once a day.
 */
const getPlaceholder = keep("placeholder", 1, async (src: string) => {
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
  return describe(Buffer.from(await response.arrayBuffer()))
})

const getPlaceholderOfCopy = keep(
  "placeholder-of-copy",
  30,
  async (address: string) =>
    describe(Buffer.from(await makeCopy(address), "base64")),
)

async function findVersion({ image, thumbnail, copies }: Image) {
  if (image) {
    try {
      // The thumbnail has the same proportions and is usually much smaller
      return { src: image, ...(await getPlaceholder(thumbnail ?? image)) }
    } catch (error) {
      console.error("Could not load image", image, error)
    }
  }
  for (const { path, original } of copies ?? []) {
    try {
      return { src: path, ...(await getPlaceholderOfCopy(original)) }
    } catch (error) {
      console.error("Could not copy image", original, error)
    }
  }
  return null
}

/**
 * Finds a version of an image that the server can resize, and its preview. One of
 * Lemmy is best, as that is already small, but it does not have all of them.
 */
export async function loadImage(image: Image) {
  // Lemmy can take as long before this, and Vercel stops the page after 30 seconds
  let timer
  const timeout = new Promise<null>(resolve => {
    timer = setTimeout(resolve, 12_000, null)
  })
  const version = await Promise.race([findVersion(image), timeout])
  clearTimeout(timer)
  return version
}
