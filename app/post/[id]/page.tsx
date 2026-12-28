import { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import styles from "./PostPage.module.css"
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
  const post = /^\d+$/.test(id) ? await getPost(id) : null
  return post ?? notFound()
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params
  return { title: (await findPost(id)).title }
}

export default async function Page({ params }: Props) {
  const { id } = await params
  return (
    <>
      <Post post={await findPost(id)} isFirst />
      <footer className={styles.footer}>
        <Link href="/" prefetch={false}>
          ← RedditStories
        </Link>
      </footer>
    </>
  )
}
