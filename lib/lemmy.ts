import "server-only"

// Set in next.config.js
const host = process.env.LEMMY_HOST as string

export type Post = {
  id: number
  title: string
  text?: string
  author: string
  published: string
  url: string
  commentsUrl: string
  upvotes: number
  comments: number
  image?: string
  thumbnail?: string
  originalImage?: string
  video?: string
}

export type Community = {
  posts: Post[]
  nextCursor?: string
}

/**
 * Returns null if Lemmy says that the thing does not exist and throws on any
 * other failure, so that an outage is never mistaken for a missing page.
 */
async function request(path: string, params: Record<string, string>) {
  const url = `https://${host}/api/v3/${path}?${new URLSearchParams(params)}`
  console.log("[Lemmy] Making a request for", url)

  const response = await fetch(url, { next: { revalidate: 300 } })
  if (response.ok) {
    return response.json()
  }

  const error = await response.json().catch(() => null)
  if (response.status === 404 || error?.error === "couldnt_find_post") {
    return null
  }

  throw new Error(`Request to Lemmy failed with status ${response.status}`)
}

/**
 * Posts can link to files anywhere on the internet. The server downloads images
 * to resize them, so only accept those that the Lemmy server itself is hosting.
 */
function isHosted(url?: string) {
  return !!url?.startsWith(`https://${host}/`)
}

function isHttps(url?: string) {
  return !!url?.startsWith("https://")
}

function toPost({ post, creator, counts }: any): Post {
  const commentsUrl = `https://${host}/post/${post.id}`
  const type = post.url_content_type ?? ""
  const isImage = type.startsWith("image/")
  // Lemmy makes its own thumbnail of images that are hosted elsewhere
  const thumbnail = isHosted(post.thumbnail_url)
    ? post.thumbnail_url
    : undefined

  return {
    id: post.id,
    title: post.name,
    text: post.body,
    author: creator.name,
    published: post.published,
    url: post.url ?? commentsUrl,
    commentsUrl,
    upvotes: counts.upvotes,
    comments: counts.comments,
    image: isImage && isHosted(post.url) ? post.url : thumbnail,
    thumbnail,
    // For the browser to get when the server can not, mostly large GIFs
    originalImage: isImage && isHttps(post.url) ? post.url : undefined,
    // The browser plays videos directly, so they can come from anywhere. Those of
    // the Lemmy server go through app/pictrs, or they would not play on iPhones.
    video:
      type.startsWith("video/") && isHttps(post.url)
        ? post.url.replace(`https://${host}/pictrs/`, "/pictrs/")
        : undefined,
  }
}

const postsPerPage = 25

export async function getCommunity(
  name: string,
  cursor?: string,
): Promise<Community | null> {
  const data = await request("post/list", {
    community_name: name,
    limit: String(postsPerPage),
    // Otherwise adult communities look empty
    show_nsfw: "true",
    ...(cursor && { page_cursor: cursor }),
  })

  return (
    data && {
      posts: data.posts
        .filter(
          ({ post }: any) => !post.featured_community && !post.featured_local,
        )
        .map(toPost),
      // Lemmy also returns a cursor for the page after the last one
      nextCursor:
        data.posts.length === postsPerPage ? data.next_page : undefined,
    }
  )
}

export async function getPost(id: string): Promise<Post | null> {
  const data = await request("post", { id })
  return data && toPost(data.post_view)
}

export async function getVideo(file: string): Promise<Blob | null> {
  if (!/^[\w-]+\.\w+$/.test(file)) {
    return null
  }

  const response = await fetch(`https://${host}/pictrs/image/${file}`)
  if (response.ok) {
    const isVideo = response.headers.get("Content-Type")?.startsWith("video/")
    return isVideo ? response.blob() : null
  }

  if (response.status === 404) {
    return null
  }

  throw new Error(`Request for video failed with status ${response.status}`)
}
