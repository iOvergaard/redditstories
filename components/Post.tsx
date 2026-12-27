import styles from "./Post.module.css"
import PostMedia from "@/components/PostMedia"
import DateTime from "@/components/DateTime"
import PostText from "@/components/PostText"
import type { Post as PostData } from "@/lib/lemmy"

type Props = {
  post: PostData
  isFirst: boolean
}

export default function Post({ post, isFirst }: Props): JSX.Element {
  return (
    <article className={styles.post}>
      <header>
        <a target="_blank" rel="noopener noreferrer" href={post.commentsUrl}>
          <h2>{post.title}</h2>
        </a>
      </header>

      <PostMedia post={post} isFirst={isFirst} />

      {!!post.text && <PostText safetext={post.text} />}

      <footer>
        <p className={styles.byline}>
          <strong>{post.author}</strong>
          &nbsp;|&nbsp;
          <DateTime date={Date.parse(post.published)} />
          &nbsp;|&nbsp;
          <a target="_blank" rel="noopener noreferrer" href={post.url}>
            Link
          </a>
          &nbsp;|&nbsp;
          <a target="_blank" rel="noopener noreferrer" href={post.commentsUrl}>
            Comments ({post.comments})
          </a>
          &nbsp;|&nbsp;
          <strong>⬆️ {post.upvotes}</strong>
        </p>
      </footer>
    </article>
  )
}
