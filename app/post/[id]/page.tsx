import { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import styles from "./PostPage.module.css"
import CommunityLink from "@/components/CommunityLink"
import Post from "@/components/Post"
import { getPost } from "@/lib/lemmy"

type Props = {
  params: Promise<{ id: string }>
}

export const revalidate = 300

// Lemmy can take more than the ten seconds that Vercel allows by default
export const maxDuration = 30

// Build no pages up front, but cache each one after its first visit
export function generateStaticParams() {
  return []
}

async function findPost(id: string) {
  return (await getPost(id)) ?? notFound()
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params
  return { title: (await findPost(id)).title }
}

export default async function Page({ params }: Props) {
  const { id } = await params
  const post = await findPost(id)
  return (
    <>
      <Post post={post} isFirst isPage />
      <footer className={styles.footer}>
        {post.community && (
          <p>
            <CommunityLink name={post.community}>
              /c/{post.community}
            </CommunityLink>
          </p>
        )}
        <Link href="/" prefetch={false}>
          ← RedditStories
        </Link>
      </footer>
    </>
  )
}
