import "server-only"

import React from "react"
import Image from "next/image"
import { getPlaiceholder } from "plaiceholder"
import type { Post } from "@/lib/lemmy"

type Props = {
  post: Post
  isFirst: boolean
}

async function getPlaceholder(src: string) {
  const response = await fetch(src)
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

export default async function PostMedia({ post, isFirst }: Props) {
  if (post.video) {
    return (
      <video
        src={post.video}
        controls
        loop
        muted
        playsInline
        // Even "metadata" can download megabytes for each video on the page
        preload="none"
        style={{
          width: "100%",
          height: "auto",
          maxHeight: "100vh",
        }}
      ></video>
    )
  }

  if (!post.image) {
    // The browser does not load a lazy image until its details are opened
    return (
      post.externalImage && (
        <details>
          <summary>Show image from {new URL(post.externalImage).host}</summary>
          {/* eslint-disable-next-line @next/next/no-img-element -- Next.js only optimises images from known servers */}
          <img
            src={post.externalImage}
            alt=""
            loading="lazy"
            style={{ width: "100%", height: "auto" }}
          />
        </details>
      )
    )
  }

  // Originals can be several megabytes each, and downloading all of them takes
  // longer than Vercel allows. The thumbnail has the same proportions.
  const src = post.thumbnail ?? post.image
  // One broken image should not take the rest of the page down with it
  const placeholder = await getPlaceholder(src).catch(error => {
    console.error("Could not load image", src, error)
    return null
  })

  return (
    placeholder && (
      <Image
        alt=""
        sizes="(max-width: 756px) 100vw, 756px"
        width={756}
        height={Math.round(756 / placeholder.aspectRatio)}
        style={{
          width: "100%",
          height: "auto",
        }}
        src={post.image}
        placeholder="blur"
        blurDataURL={placeholder.blurDataURL}
        preload={isFirst}
      />
    )
  )
}
