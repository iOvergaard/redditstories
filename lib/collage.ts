import "server-only"

import { findImages } from "@/components/PostText"
import type { Image, Post } from "@/lib/lemmy"
import { getPlaceholder } from "@/lib/placeholder"

export type Picture = {
  id: string
  title: string
  alt?: string
  /** The page of the post */
  href: string
  /** The width divided by the height */
  ratio: number
  /** How much of the width of a phone it gets, in percent */
  share: number
  /** Hosted by Lemmy, so the server can resize it. Of a GIF or video, it is a still. */
  image?: string
  blur?: string
  kind?: "GIF" | "video"
  /** What only loads after a tap: a GIF, a video or an image on another server */
  file?: string
  /** Where the file or the full image is, when Lemmy does not host it */
  source?: string
  /** The page to watch a video on, when the app cannot play it */
  videoPage?: string
}

const host = `https://${process.env.LEMMY_HOST}`

// Some posts have dozens, and each one needs a request to Lemmy
const maxPerPost = 10

/** Most communities are for reading, so only offer this where it makes sense */
export function hasPictures(posts: Post[]) {
  const pictures = posts.filter(
    // Articles have an image as well
    ({ image, still, originalImage, video, videoPage }) =>
      (image || still) && (originalImage || video || videoPage),
  )
  return pictures.length > 3 && pictures.length >= posts.length / 2
}

type Media = Image & Pick<Post, "video" | "videoPage">

async function describe(
  media: Media,
  post: Post,
  id: string,
): Promise<Omit<Picture, "share"> | null> {
  const { originalImage, video, videoPage } = media
  const isGif = !video && !!originalImage?.endsWith(".gif")
  const src = media.thumbnail ?? media.image ?? media.still
  const image = media.image ?? media.still
  const placeholder =
    src &&
    (await getPlaceholder(src).catch(error => {
      console.error("Could not load image", src, error)
      return null
    }))

  const original = video ?? originalImage
  const isShown = !!image && !!placeholder
  if (!isShown && !original && !videoPage) {
    return null
  }

  return {
    id,
    title: post.title,
    alt: media.alt,
    // The app cannot show posts that it reads from other servers
    href: post.commentsUrl.replace(`${host}/`, "/"),
    // Otherwise there is only a title, which needs less room
    ratio: isShown ? placeholder.aspectRatio : 0.75,
    ...(isShown && { image, blur: placeholder.blurDataURL }),
    kind: video || videoPage ? "video" : isGif ? "GIF" : undefined,
    file: video || isGif || !isShown ? original : undefined,
    source:
      original?.startsWith("/") || original?.startsWith(`${host}/`)
        ? undefined
        : original,
    videoPage: video ? undefined : videoPage,
  }
}

// The height of a row before it is stretched to the width, in percent of the width.
// The styles have the same number.
const rowHeight = 38

/** Very long or wide images are cut off, but not after a tap */
function limitRatio(ratio: number) {
  return Math.min(Math.max(ratio, 0.5), 2.6)
}

/**
 * The browser makes the rows. This does the same for a phone, to know how large
 * each picture will be, so that the phone can download one that is just as large.
 */
function getShares(ratios: number[]) {
  const rows: number[][] = []
  let width = Infinity
  for (const ratio of ratios.map(limitRatio)) {
    width += ratio * rowHeight
    if (width > 100) {
      rows.push([])
      width = ratio * rowHeight
    }
    rows.at(-1)!.push(ratio)
  }
  return rows.flatMap(row => {
    const total = row.reduce((sum, ratio) => sum + ratio, 0)
    return row.map(ratio => Math.round((ratio / total) * 100))
  })
}

export async function getPictures(posts: Post[]): Promise<Picture[]> {
  const pictures = await Promise.all(
    posts.flatMap(post => {
      const hasMedia =
        post.image || post.originalImage || post.video || post.videoPage
      return [...(hasMedia ? [post] : []), ...findImages(post)]
        .slice(0, maxPerPost)
        .map((media, index) =>
          describe(
            media,
            post,
            index ? `${post.id}-${index + 1}` : `${post.id}`,
          ),
        )
    }),
  )
  const found = pictures.filter(picture => picture !== null)
  const shares = getShares(found.map(({ ratio }) => ratio))
  return found.map((picture, index) => ({ ...picture, share: shares[index] }))
}
