import "server-only"

import React from "react"
import Image from "next/image"
import type { Image as ImageData } from "@/lib/lemmy"
import { getPlaceholder } from "@/lib/placeholder"

type Props = ImageData & {
  alt?: string
  preload?: boolean
}

export default async function PostImage({
  image,
  thumbnail,
  originalImage,
  alt,
  preload,
}: Props) {
  // The thumbnail has the same proportions and is usually much smaller
  const src = thumbnail ?? image
  // One broken image should not take the rest of the page down with it
  const placeholder =
    src &&
    (await getPlaceholder(src).catch(error => {
      console.error("Could not load image", src, error)
      return null
    }))

  // Is also what the browser shows when an image is gone
  const original = originalImage ? new URL(originalImage) : undefined
  const kind = original?.pathname.endsWith(".gif") ? "GIF" : "image"
  const source = original && `${kind} from ${original.host}`

  if (image && placeholder) {
    // Lemmy only has a small copy of images on other servers
    const isCopy = !!original && image === thumbnail && image !== originalImage
    const picture = (
      <Image
        alt={alt || (isCopy ? `Open ${source}` : "")}
        // The sharpest phones look the same with two thirds of their pixels, and
        // that is half the download
        sizes="(min-resolution: 2.5dppx) and (max-width: 756px) 67vw, (max-width: 756px) 100vw, 756px"
        width={756}
        height={Math.round(756 / placeholder.aspectRatio)}
        style={{
          width: "100%",
          height: "auto",
        }}
        src={image}
        placeholder="blur"
        blurDataURL={placeholder.blurDataURL}
        preload={preload}
        fetchPriority={preload ? "high" : undefined}
      />
    )
    return isCopy ? (
      <a target="_blank" rel="noopener noreferrer" href={original.href}>
        {picture}
      </a>
    ) : (
      picture
    )
  }

  if (!original) {
    return null
  }

  // The browser does not load a lazy image until its details are opened
  return (
    <details>
      <summary>Show {source}</summary>
      {/* eslint-disable-next-line @next/next/no-img-element -- Next.js only optimises images from known servers */}
      <img
        src={original.href}
        alt={alt || source}
        loading="lazy"
        style={{ width: "100%", height: "auto" }}
      />
    </details>
  )
}
