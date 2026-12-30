import "server-only"

import React from "react"
import PostImage from "@/components/PostImage"
import Video from "@/components/Video"
import type { Post } from "@/lib/lemmy"

type Props = {
  post: Post
  isFirst: boolean
}

export default function PostMedia({ post, isFirst }: Props) {
  if (post.video) {
    return <Video src={post.video} />
  }

  return (
    <>
      <PostImage
        image={post.image}
        thumbnail={post.thumbnail}
        originalImage={post.originalImage}
        copies={post.copies}
        alt={post.alt}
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
