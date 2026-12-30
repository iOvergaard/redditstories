import "server-only"

import React from "react"
import Image from "next/image"
import type { Image as ImageData } from "@/lib/lemmy"
import { loadImage } from "@/lib/placeholder"

type Props = ImageData & {
  alt?: string
  preload?: boolean
}

export default async function PostImage({
  image,
  thumbnail,
  originalImage,
  copies,
  alt,
  preload,
}: Props) {
  // Is also what the browser shows when an image is gone
  const original = originalImage ? new URL(originalImage) : undefined
  const kind = original?.pathname.endsWith(".gif") ? "GIF" : "image"
  const source = original && `${kind} from ${original.host}`

  // A copy of a GIF does not move, so the reader gets the original after a tap
  const loaded =
    kind === "GIF" ? null : await loadImage({ image, thumbnail, copies })

  if (loaded) {
    const { src } = loaded
    // These are only small
    const isCopy =
      !!original &&
      (src === thumbnail || src !== image) &&
      src !== originalImage
    const picture = (
      <Image
        alt={alt || (isCopy ? `Open ${source}` : "")}
        // The sharpest phones look the same with two thirds of their pixels, and
        // that is half the download
        sizes="(min-resolution: 2.5dppx) and (max-width: 756px) 67vw, (max-width: 756px) 100vw, 756px"
        width={756}
        height={Math.round(756 / loaded.aspectRatio)}
        style={{
          width: "100%",
          height: "auto",
        }}
        src={src}
        placeholder="blur"
        blurDataURL={loaded.blurDataURL}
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
