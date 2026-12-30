import styles from "./Post.module.css"
import PostMedia from "@/components/PostMedia"
import DateTime from "@/components/DateTime"
import PostText from "@/components/PostText"
import type { Post as PostData } from "@/lib/lemmy"

type Props = {
  post: PostData
  isFirst: boolean
  /** The only post on the page, so its title is that of the page */
  isPage?: boolean
}

export default function Post({ post, isFirst, isPage }: Props) {
  return (
    <article className={styles.post} id={`story-${post.number ?? post.id}`}>
      <header>
        <p className={styles.issue}>
          {post.isAdult && "NSFW · "}
          {post.number && `Story ${post.number.toLocaleString("en")} · `}
          {post.published ? (
            <DateTime date={Date.parse(post.published)} />
          ) : (
            post.edition
          )}
        </p>
        <a target="_blank" rel="noopener noreferrer" href={post.commentsUrl}>
          <h2 aria-level={isPage ? 1 : undefined}>{post.title}</h2>
        </a>
      </header>

      {post.restUrl && (
        <p className={styles.byline}>
          Only the beginning of this story was archived.
        </p>
      )}

      <PostMedia post={post} isFirst={isFirst} />

      {!!post.text && <PostText post={post} />}

      {post.restUrl && (
        <p className={styles.byline}>
          The archived copy ends here.{" "}
          <a target="_blank" rel="noopener noreferrer" href={post.restUrl}>
            Read the rest on Reddit
          </a>
        </p>
      )}

      <footer>
        <p className={styles.byline}>
          <strong>{post.author}</strong>
          &nbsp;|&nbsp;
          <a target="_blank" rel="noopener noreferrer" href={post.url}>
            Link
          </a>
          {post.comments !== undefined && (
            <>
              &nbsp;|&nbsp;
              <a
                target="_blank"
                rel="noopener noreferrer"
                href={post.commentsUrl}
              >
                Comments ({post.comments})
              </a>
            </>
          )}
        </p>
      </footer>
    </article>
  )
}
