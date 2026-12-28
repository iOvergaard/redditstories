import "server-only"

import React from "react"
import PostImage from "@/components/PostImage"
import type { Post } from "@/lib/lemmy"

type Props = {
  post: Post
  isFirst: boolean
}

export default function PostMedia({ post, isFirst }: Props) {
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

  return (
    <>
      <PostImage
        image={post.image}
        thumbnail={post.thumbnail}
        originalImage={post.originalImage}
        preload={isFirst}
      />
      {post.videoPage && (
        <p>
          <a target="_blank" rel="noopener noreferrer" href={post.videoPage}>
            Watch on {new URL(post.videoPage).host.replace("www.", "")}
          </a>
        </p>
      )}
    </>
  )
}
