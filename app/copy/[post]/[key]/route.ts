import { makeCopy } from "@/lib/copy"
import { findOriginal } from "@/lib/lemmy"

type Context = {
  params: Promise<{ post: string; key: string }>
}

// Lemmy can take more than the ten seconds that Vercel allows by default
export const maxDuration = 30

/** A small copy of a picture in a post, for when Lemmy does not have one */
export async function GET(_: Request, { params }: Context) {
  const { post, key } = await params
  const original = await findOriginal(post, key)
  if (!original) {
    return new Response("Not Found", { status: 404 })
  }

  return new Response(Buffer.from(await makeCopy(original), "base64"), {
    headers: {
      "Cache-Control": "public, max-age=2592000, s-maxage=2592000, immutable",
      "Content-Type": "image/webp",
    },
  })
}
