import "server-only"

import React from "react"
import Image from "next/image"
import { getPlaiceholder } from "plaiceholder"
import type { Post } from "@/lib/lemmy"

type Props = {
  post: Post
  isFirst: boolean
}

async function getPlaiceholderImage(src: string, hasPriority = false) {
  const response = await fetch(src)
  if (!response.ok) {
    throw new Error(`Request for image failed with status ${response.status}`)
  }

  const file = Buffer.from(await response.arrayBuffer())
  const { base64, metadata } = await getPlaiceholder(file)
  return {
    src,
    width: metadata.width,
    height: metadata.height,
    blurDataURL: base64,
    priority: hasPriority,
  }
}

export default async function PostMedia({ post, isFirst }: Props) {
  if (post.video) {
    return (
      <video
        src={post.video}
        controls
        loop
        muted
        playsInline
        preload="metadata"
        style={{
          width: "100%",
          height: "auto",
          maxHeight: "100vh",
        }}
      ></video>
    )
  }

  if (!post.image) {
    return null
  }

  // One broken image should not take the rest of the page down with it
  const image = await getPlaiceholderImage(post.image, isFirst).catch(error => {
    console.error("Could not load image", post.image, error)
    return null
  })

  return (
    image && (
      <Image
        alt=""
        sizes="(max-width: 756px) 100vw, 756px"
        width={756}
        height={Math.round(image.height * (756 / image.width))}
        style={{
          width: "100%",
          height: "auto",
        }}
        src={image.src}
        placeholder="blur"
        blurDataURL={image.blurDataURL}
        priority={image.priority}
      />
    )
  )
}
