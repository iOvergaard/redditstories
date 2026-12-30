import { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import styles from "../../c/[...slugs]/Community.module.css"
import Collage from "@/components/Collage"
import Controls from "@/components/Controls"
import NextPageLink from "@/components/NextPageLink"
import { getPictures } from "@/lib/collage"
import { getCommunity, isArchive } from "@/lib/lemmy"
import { getName } from "@/lib/params"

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
  const community = getName(slugs[0])

  return {
    title: `c/${community}`,
    description: `Pictures from ${community}`,
  }
}

/** The pictures of /c/name?view=collage, see the rewrite in next.config.js */
export default async function Page({ params }: Props) {
  const { slugs } = await params
  const community = getName(slugs[0])
  const cursor = slugs[1]

  const data = await getCommunity(community, cursor)

  if (!data) {
    notFound()
  }

  const path = `/c/${community}`
  const next =
    data.nextCursor && `${path}?view=collage&pageCursor=${data.nextCursor}`
  const pictures = await getPictures(data.posts)

  return (
    <article className={pictures.length ? styles.stories : styles.empty}>
      <Link href="/">
        <h1 className={styles.title}>{community}</h1>
      </Link>
      {data.posts.length > 0 && (
        <Controls
          path={path}
          cursor={cursor}
          numbered={data.numbered}
          isCollage
        />
      )}
      {pictures.length ? (
        <Collage pictures={pictures} next={next} />
      ) : (
        <p>This page has no pictures</p>
      )}
      <footer className={styles.footer}>
        {/* Archives get nothing new */}
        {!isArchive(community) && (
          <Link href={`${path}?view=collage`} prefetch={false}>
            Refresh 🔃
          </Link>
        )}
        {!isArchive(community) && !!next && <>&nbsp;|&nbsp;</>}
        {!!next && <NextPageLink href={next} />}
        {isArchive(community) && !next && <p>The end</p>}
      </footer>
    </article>
  )
}
