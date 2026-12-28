import { notFound, redirect } from "next/navigation"
import { getPostOfComment } from "@/lib/lemmy"

type Props = {
  params: Promise<{ id: string }>
}

export const revalidate = 300

// Lemmy can take more than the ten seconds that Vercel allows by default
export const maxDuration = 30

export function generateStaticParams() {
  return []
}

/** Lemmy has addresses for comments. The app does not show those, so open the post. */
export default async function Page({ params }: Props) {
  const post = await getPostOfComment((await params).id)
  if (!post) {
    notFound()
  }
  redirect(`/post/${post}`)
}
