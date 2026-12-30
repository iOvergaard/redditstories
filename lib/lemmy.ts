import { getEpisodes, isBofh } from "@/lib/bofh"
import { getKey } from "@/lib/copy"
import { findStills } from "@/lib/stills"
import "server-only"

// Set in next.config.js
const host = process.env.LEMMY_HOST as string
const imageHosts = (process.env.IMAGE_HOSTS as string).split(" ")

// Copied stories from Reddit until August 2026. Other servers do not have most of
// them, so its communities are read from the server itself.
const archiveHost = "lemmit.online"
const archiveSuffix = `@${archiveHost}`

// It no longer has these, but others kept their copies. A second server is for when
// the first does not answer, and needs the same stories, or their numbers differ.
// Those of tech support are at most one apart.
const moved = new Map([
  ["talesfromtechsupport@lemmit.online", ["discuss.tchncs.de", "reddthat.com"]],
  ["talesfromretail@lemmit.online", ["infosec.pub"]],
])

/** Archives get no new stories */
export function isArchive(name: string) {
  return name.endsWith(archiveSuffix) || isBofh(name)
}

/** Finds the servers that have a community and the name that they use */
function locate(name: string): [servers: string[], name: string] {
  const servers = moved.get(name)
  if (servers) {
    return [servers, name]
  }
  return name.endsWith(archiveSuffix)
    ? [[archiveHost], name.slice(0, -archiveSuffix.length)]
    : [[host], name]
}

/** A small copy of a picture that Lemmy does not have, see app/copy */
type Copy = { path: string; original: string }

export type Image = {
  /** Hosted by a Lemmy server that we know, so our server can resize it */
  image?: string
  thumbnail?: string
  /** For the browser to get when the server can not, mostly large GIFs */
  originalImage?: string
  /** What our server can show when Lemmy has nothing, with the best one first */
  copies?: Copy[]
  /** A sharper one than Lemmy's own copy, which is 512 pixels at most */
  large?: string
  /** What the image shows, for people who cannot see it */
  alt?: string
}

export type Post = Image & {
  id: number
  /** Counted from the first story in an archive */
  number?: number
  title: string
  text?: string
  author: string
  published?: string
  /** Shown when the date is not known */
  edition?: string
  url: string
  commentsUrl: string
  comments?: number
  video?: string
  /** The page with the video, when the app cannot play it */
  videoPage?: string
  /** Where the rest of the text is, when only the beginning was archived */
  restUrl?: string
  /** Not what the community is for, so its pictures wait for a tap */
  isAdult?: boolean
  /** Only when the post has a page of its own */
  community?: string
}

export type Community = {
  posts: Post[]
  nextCursor?: string
  /** What to read after the last page */
  newer?: { href: string; title: string }
  /** What the author asks to show with the stories */
  credit?: string
  /** When the stories have numbers and so have the pages */
  numbered?: { total: number; perPage: number }
}

/**
 * Returns null if Lemmy says that the thing does not exist and throws on any
 * other failure, so that an outage is never mistaken for a missing page.
 */
async function request(
  path: string,
  params: Record<string, string>,
  server = host,
  signal?: AbortSignal,
) {
  const url = `https://${server}/api/v3/${path}?${new URLSearchParams(params)}`
  console.log("[Lemmy] Making a request for", url)

  let response = await fetch(url, { next: { revalidate: 300 }, signal })
  if (response.status === 503) {
    // It is only busy for a moment. Without a signal, React repeats the first answer.
    await new Promise(resolve => setTimeout(resolve, 1000))
    response = await fetch(url, {
      next: { revalidate: 300 },
      signal: signal ?? AbortSignal.timeout(20_000),
    })
  }
  if (response.ok) {
    return response.json()
  }

  // Without this, the answer is from something else, like a server in between
  const error = await response.json().catch(() => null)
  if (
    error?.error &&
    (response.status === 404 ||
      ["couldnt_find_post", "couldnt_find_comment"].includes(error.error) ||
      error.message === "Could not parse pagination token")
  ) {
    return null
  }

  throw new Error(`Request to Lemmy failed with status ${response.status}`)
}

/**
 * Posts can link to files anywhere on the internet. The server downloads images
 * to resize them, so only accept those that the Lemmy server itself is hosting,
 * and small versions of those on a few others.
 */
function isHosted(url?: string) {
  return !!url?.startsWith(`https://${host}/`)
}

/** Finds the file on one of the other servers, without any options */
function findFile(address?: string) {
  const url = URL.parse(address ?? "")
  return url?.protocol === "https:" &&
    imageHosts.includes(url.host) &&
    /^\/pictrs\/image\/[\w-]+\.\w+$/.test(url.pathname)
    ? url.origin + url.pathname
    : undefined
}

function isHttps(url?: string) {
  return !!url?.startsWith("https://")
}

/**
 * Next.js does not resize GIFs and one can be many megabytes, so the browser gets
 * those after a tap. The copy on the Lemmy server often outlives the original.
 */
function describeImage(
  hosted?: string,
  original?: string,
  thumbnail?: string,
): Image {
  if (hosted?.endsWith(".gif")) {
    return { originalImage: hosted }
  }

  const file = findFile(hosted)
  return file
    ? {
        // The sizes that next.config.js allows
        image: `${file}?format=webp&thumbnail=1024`,
        thumbnail: `${file}?format=webp&thumbnail=256`,
        originalImage: original,
      }
    : { image: hosted, thumbnail, originalImage: original }
}

// Addresses with a query are left out, as those usually expire
function isVideoFile(url?: string) {
  return /\.(mp4|webm)$/i.test(url ?? "")
}

/** Imgur has a page for each of its GIFs, which are videos */
function fixAddress(url?: string) {
  return url?.replace(/^(https:\/\/i\.imgur\.com\/\w+)\.gifv$/, "$1.mp4")
}

/**
 * The browser plays videos directly, so they can come from anywhere. Those of the
 * Lemmy server go through app/pictrs, or they would not play on iPhones.
 */
function getVideoSource(file: string) {
  return file.replace(`https://${host}/pictrs/`, "/pictrs/")
}

function getCopies(id: number, addresses: string[]): Copy[] {
  return [...new Set(addresses)].map(original => ({
    path: `/copy/${id}/${getKey(original)}`,
    original,
  }))
}

function getAddresses(text?: string): string[] {
  return text?.match(/https:\/\/[^\s<>"')\]]+/g) ?? []
}

/** Finds the picture that a copy is of, but only when it is in the post */
export async function findOriginal(id: string, key: string) {
  const post = await getPost(id)
  return [
    ...(post?.copies ?? []).map(({ original }) => original),
    ...getAddresses(post?.text).flatMap(address => [
      address,
      ...findStills(address),
    ]),
  ].find(original => getKey(original) === key)
}

/** Leaves out all that shows without a tap */
function cover({ image, originalImage }: Image): Image {
  return { originalImage: originalImage ?? image }
}

/** Describes an image in the text of a post, which can also be a video */
export function getMedia(
  address: string,
  post: Post,
): (Image & { video?: string }) | null {
  const url = URL.parse(fixAddress(address)!)
  if (url?.protocol !== "https:") {
    return null
  }
  // Other servers have other numbers for the same post
  const canCopy =
    isHosted(post.commentsUrl) && getAddresses(post.text).includes(address)
  if (isVideoFile(url.href)) {
    return {
      video: getVideoSource(url.href),
      copies: canCopy ? getCopies(post.id, findStills(address)) : [],
    }
  }
  const isLemmy = url.href.startsWith(`https://${host}/pictrs/image/`)
  const image = describeImage(
    // Without its options, as the server asks for other sizes
    isLemmy ? url.origin + url.pathname : findFile(url.href),
    address,
  )
  return post.isAdult
    ? cover(image)
    : { ...image, copies: canCopy ? getCopies(post.id, [address]) : [] }
}

// Lemmy does not always know that a page on these sites is a video
const videoSites =
  /(^|\.)(youtube\.com|youtu\.be|vimeo\.com|streamable\.com|redgifs\.com)$/

/** Finds the file of a video, or else the page to watch it on */
function describeVideo(post: any): Pick<Post, "video" | "videoPage"> {
  const type = post.url_content_type ?? ""
  const url = fixAddress(post.url)
  const isVideo = type.startsWith("video/") || (!type && isVideoFile(url))
  // For a page with a video, Lemmy often knows the file
  const embed = isVideoFile(post.embed_video_url)
    ? post.embed_video_url
    : undefined
  const file = isVideo ? url : embed
  if (isHttps(file)) {
    return { video: getVideoSource(file) }
  }

  const page = URL.parse(post.url)
  const isPage =
    isVideo ||
    !!post.embed_video_url ||
    (!type.startsWith("image/") && videoSites.test(page?.hostname ?? ""))
  return { videoPage: isPage ? page?.href : undefined }
}

const archiveBot = "https://lemmit.online/u/bot"
const archiveIntro =
  /^#{5} [^\n]*Lemmit Bot[^\n]*\n[^\n]* by \[\/u\/([^\]\s]+)\][^\n]*\n(?:\n\*\*Original Title\*\*: ([^\n]+)\n)?\*\*\*\n/
const archiveEnd =
  /\n\*\*\*\nContent cut off\. Read original on (https:\S+)\s*$/

/**
 * The stories from Reddit were posted by a bot. It put the real author, and the
 * title when that was too long, above the text and cut it at 10,000 characters.
 */
function describeArchive(post: any, creator: any): Partial<Post> {
  // The old version of Reddit shows nothing without a login
  const fixLinks = (text?: string) =>
    text?.replaceAll("https://old.reddit.com/", "https://www.reddit.com/")

  const body = fixLinks(post.body) ?? ""
  const intro = archiveIntro.exec(body)
  // Anyone could write such an intro to pretend to be someone else
  if (creator.actor_id !== archiveBot || !intro) {
    return {}
  }

  const [{ length }, author, title] = intro
  return {
    text: body
      .slice(length)
      .replace(archiveEnd, "")
      // A few stories have these instead of quotes
      .replace(/^(&gt; ?)+/gm, quotes => quotes.replaceAll("&gt;", ">")),
    author,
    restUrl: archiveEnd.exec(body)?.[1],
    ...(title && { title }),
    ...(post.url && { url: fixLinks(post.url) }),
  }
}

function toPost(
  { post, creator, counts, community }: any,
  server = host,
): Post {
  const commentsUrl = `https://${server}/post/${post.id}`
  const type = post.url_content_type ?? ""
  // Lemmy does not always know the type of files on other servers
  const isImage = type
    ? type.startsWith("image/")
    : /\.(jpe?g|png|gif|webp|avif)$/i.test(URL.parse(post.url)?.pathname ?? "")
  // Lemmy makes its own thumbnail of images that are hosted elsewhere
  const thumbnail = isHosted(post.thumbnail_url)
    ? post.thumbnail_url
    : undefined

  const picture = isImage ? post.url : undefined
  const original = isHttps(picture) ? picture : undefined
  const image = describeImage(
    isHosted(picture)
      ? picture
      : (thumbnail ?? findFile(picture) ?? findFile(post.thumbnail_url)),
    original,
    thumbnail,
  )
  const video = describeVideo(post)
  const stills =
    video.video || video.videoPage
      ? [
          ...findStills(post.embed_video_url),
          ...findStills(post.url),
          ...(isHttps(post.thumbnail_url) ? [post.thumbnail_url] : []),
        ]
      : []

  // Lemmy hides these from visitors without an account
  const isAdult = post.nsfw && !community.nsfw
  // Other servers have other numbers for the same post
  const copies =
    server === host && !isAdult
      ? getCopies(
          post.id,
          // Of a GIF, Lemmy can have one that outlives the original
          original ? [original, image.originalImage ?? original] : stills,
        )
      : []
  const isSmall = !!original && !!thumbnail && image.image === thumbnail

  return {
    id: post.id,
    title: post.name,
    text: post.body,
    author: creator.name,
    published: post.published,
    url: post.url ?? commentsUrl,
    commentsUrl,
    comments: counts.comments,
    ...(isAdult ? cover(image) : image),
    isAdult,
    copies,
    large: isSmall
      ? (describeImage(findFile(original)).image ?? copies[0]?.path)
      : undefined,
    alt: post.alt_text,
    ...video,
    ...describeArchive(post, creator),
  }
}

const postsPerPage = 25

export async function getCommunity(
  name: string,
  cursor?: string,
): Promise<Community | null> {
  if (isBofh(name)) {
    return getEpisodes(name, cursor)
  }

  const [servers, community] = locate(name)
  // The cursors of Lemmy only work on the server that made them
  const isNumbered = moved.has(name) && /^[1-9]\d{0,8}$/.test(cursor ?? "1")
  const page = Number(cursor ?? 1)
  let failure: unknown

  for (const server of servers) {
    // Leave enough time to ask the next one
    const signal = servers.length > 1 ? AbortSignal.timeout(10_000) : undefined
    try {
      const [data, about] = await Promise.all([
        request(
          "post/list",
          {
            community_name: community,
            limit: String(postsPerPage),
            // Otherwise adult communities look empty
            show_nsfw: "true",
            ...(isNumbered
              ? // Start with the oldest, so that parts are in the right order
                { page: String(page), sort: "Old" }
              : cursor && { page_cursor: cursor }),
          },
          server,
          signal,
        ),
        isNumbered && request("community", { name: community }, server, signal),
      ])
      if (data) {
        const nextCursor = isNumbered ? String(page + 1) : data.next_page
        const before = (page - 1) * postsPerPage
        return {
          posts: data.posts
            .filter(
              ({ post }: any) =>
                !post.featured_community && !post.featured_local,
            )
            .map((view: any, index: number) => ({
              ...toPost(view, server),
              number: isNumbered ? before + index + 1 : undefined,
            })),
          numbered: about
            ? {
                total: about.community_view.counts.posts,
                perPage: postsPerPage,
              }
            : undefined,
          // Lemmy also returns a cursor for the page after the last one
          nextCursor:
            data.posts.length === postsPerPage ? nextCursor : undefined,
        }
      }
    } catch (error) {
      console.error("Could not get", community, "from", server, error)
      failure = error
    }
  }

  if (failure) {
    throw failure
  }
  return null
}

// Lemmy fails on anything else, which would look like an outage
function isId(id: string) {
  return /^\d+$/.test(id) && Number(id) < 2 ** 31
}

export async function getPost(id: string): Promise<Post | null> {
  const data = isId(id) ? await request("post", { id }) : null
  return (
    data && {
      ...toPost(data.post_view),
      community: getFullName(data.post_view.community),
    }
  )
}

/** Finds the number of the post that a comment belongs to */
export async function getPostOfComment(id: string): Promise<number | null> {
  const data = isId(id) ? await request("comment", { id }) : null
  return data && data.comment_view.comment.post_id
}

/** All of it, as Lemmy does not say how long a video is, and an iPhone asks for that */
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

export type FoundCommunity = {
  name: string
  title: string
  posts: number
  activePeople: number
  isAdult: boolean
}

function getFullName({ name, actor_id }: any): string {
  const server = new URL(actor_id).host
  return server === host ? name : `${name}@${server}`
}

function toFoundCommunity({ community, counts }: any): FoundCommunity {
  return {
    name: getFullName(community),
    title: community.title,
    posts: counts.posts,
    activePeople: counts.users_active_month,
    isAdult: community.nsfw,
  }
}

/**
 * Lemmy leaves adult communities out when searching without a login. This server
 * knows them, also those of other servers. It runs PieFed, which has a similar API.
 */
async function findAdultCommunities(query: string): Promise<string[]> {
  const params = { q: query, type_: "Communities", limit: "50", nsfw: "Only" }
  const response = await fetch(
    `https://fedinsfw.app/api/alpha/search?${new URLSearchParams(params)}`,
    { next: { revalidate: 300 }, signal: AbortSignal.timeout(5000) },
  )
  if (!response.ok) {
    throw new Error(`Request to FediNSFW failed with status ${response.status}`)
  }

  const { communities } = await response.json()
  return communities
    .sort((a: any, b: any) => b.counts.post_count - a.counts.post_count)
    .map(({ community }: any) => {
      const server = new URL(community.actor_id).host
      return server === host ? community.name : `${community.name}@${server}`
    })
}

/** Finds communities on all servers that the Lemmy server has a copy of */
export async function findCommunities(
  query: string,
): Promise<FoundCommunity[]> {
  const params = {
    q: query,
    type_: "Communities",
    sort: "TopAll",
    limit: "50",
  }
  const [data, archive, adultCommunities] = await Promise.all([
    request("search", { ...params, listing_type: "All" }),
    // The other results are still useful without these
    request(
      "search",
      { ...params, listing_type: "Local" },
      archiveHost,
      AbortSignal.timeout(5000),
    ).catch(error => {
      console.error("Could not search the archive", error)
      return null
    }),
    findAdultCommunities(query).catch(error => {
      console.error("Could not find adult communities", error)
      return []
    }),
  ])

  const words = query.toLowerCase()
  const movedCommunities = [...moved.keys()].filter(name =>
    name.includes(words.replaceAll(" ", "")),
  )

  // Not all of them have a copy, and only Lemmy knows how many posts it has
  const copies = await Promise.all(
    [...movedCommunities, ...adultCommunities.slice(0, 20)].map(fullName => {
      const [[server], name] = locate(fullName)
      const signal = AbortSignal.timeout(5000)
      return request("community", { name }, server, signal).catch(() => null)
    }),
  )

  const relevance = ({ name, title }: FoundCommunity) => {
    if (name.split("@")[0].toLowerCase() === words) return 2
    return ` ${name} ${title}`.toLowerCase().includes(` ${words}`) ? 1 : 0
  }

  const found: FoundCommunity[] = [
    ...data.communities,
    // Replaces the incomplete copies that the Lemmy server has
    ...(archive?.communities ?? []),
    ...copies.flatMap(copy => copy?.community_view ?? []),
  ].map(toFoundCommunity)

  // They can find the same community
  return [...new Map(found.map(item => [item.name, item])).values()]
    .filter(({ posts }) => posts > 0)
    .sort(
      (a, b) =>
        relevance(b) - relevance(a) ||
        b.activePeople - a.activePeople ||
        b.posts - a.posts,
    )
    .slice(0, 25)
}
