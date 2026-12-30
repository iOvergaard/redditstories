import { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import styles from "./Community.module.css"
import CommunityTitle from "@/components/CommunityTitle"
import Controls from "@/components/Controls"
import NextPageLink from "@/components/NextPageLink"
import Post from "@/components/Post"
import ReadingPlace from "@/components/ReadingPlace"
import { getCommunity, isArchive } from "@/lib/lemmy"
import { decodeSlug } from "@/lib/params"

type Props = {
  params: Promise<{ slugs: string[] }>
}

export const revalidate = 300

// Lemmy can take more than the ten seconds that Vercel allows by default
export const maxDuration = 30

// Build no pages up front, but cache each one after its first visit
export function generateStaticParams() {
  return []
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slugs } = await params
  const community = decodeSlug(slugs[0])

  return {
    title: `c/${community}`,
    description: `Stories from ${community}`,
  }
}

export default async function Page({ params }: Props) {
  const { slugs } = await params
  const community = decodeSlug(slugs[0])
  // Comes from ?pageCursor=, see the rewrite in next.config.js
  const cursor = slugs[1] && decodeSlug(slugs[1])

  // Every other address would keep a page of its own
  const data = slugs.length > 2 ? null : await getCommunity(community, cursor)

  if (!data) {
    notFound()
  }

  const path = `/c/${community}`
  const next = data.nextCursor && `${path}?pageCursor=${data.nextCursor}`
  // Archives open where the reader stopped, which is rarely the first page
  const isRemembered = isArchive(community) && data.posts.length > 0

  return (
    <article className={data.posts.length ? styles.stories : styles.empty}>
      <CommunityTitle name={community} />
      {isRemembered && (
        <ReadingPlace
          path={path}
          page={cursor ? `${path}?pageCursor=${cursor}` : path}
          next={next}
          total={data.numbered?.total}
        />
      )}
      {data.posts.length > 0 && (
        <Controls path={path} cursor={cursor} numbered={data.numbered} />
      )}
      {data.posts.length ? (
        data.posts.map((post, index) => (
          <Post key={post.id} post={post} isFirst={index === 0} />
        ))
      ) : (
        <p>
          {cursor ? "There are no more posts" : "This community has no posts"}
        </p>
      )}
      {data.credit && <p className={styles.credit}>{data.credit}</p>}
      <footer className={styles.footer}>
        {/* Archives get nothing new */}
        {!isRemembered && (
          <Link href={path} prefetch={false}>
            Refresh 🔃
          </Link>
        )}
        {!isRemembered && !!next && <>&nbsp;|&nbsp;</>}
        {!!next && <NextPageLink href={next} />}
        {isRemembered && !next && !data.newer && <p>The end</p>}
        {data.newer && (
          <Link
            href={data.newer.href}
            prefetch={false}
            target={data.newer.href.startsWith("/") ? undefined : "_blank"}
            rel="noopener noreferrer"
          >
            {data.newer.title}
          </Link>
        )}
      </footer>
    </article>
  )
}
