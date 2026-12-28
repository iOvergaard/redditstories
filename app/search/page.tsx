import type { Metadata } from "next"
import Link from "next/link"
import { redirect } from "next/navigation"
import styles from "./Results.module.css"
import CommunityLink from "@/components/CommunityLink"
import Search from "@/components/Search"
import { findCommunities } from "@/lib/lemmy"

type Props = {
  searchParams: Promise<{ q?: string | string[] }>
}

export const metadata: Metadata = {
  title: "Search",
}

// Lemmy can take more than the ten seconds that Vercel allows by default
export const maxDuration = 30

/** Finds the page in this app for the address of a community, post or comment */
function findPath(query: string) {
  const url = URL.parse(query)
  const isHost = url?.host === process.env.LEMMY_HOST
  // Other servers have other numbers for the same post
  const post = /^\/(post|comment)\/\d+/.exec(url?.pathname ?? "")
  if (post && isHost) {
    return post[0]
  }

  const [, type, name] = /^\/([cr])\/([^/]+)/.exec(url?.pathname ?? "") ?? []
  if (!name) {
    return null
  }
  // Reddit addresses find the community with the same name
  const isFull = isHost || type === "r" || name.includes("@")
  return `/c/${name}${isFull ? "" : `@${url?.host}`}`.toLowerCase()
}

export default async function Page({ searchParams }: Props) {
  const query = String((await searchParams).q ?? "").trim()
  if (!query) {
    redirect("/")
  }

  const path = findPath(query)
  if (path) {
    redirect(path)
  }

  // Go straight to names written as /c/name, r/name, !name@server or name@server
  const name = query.toLowerCase().replace(/^(\/?[cr]\/|!)/, "")
  if (name !== query.toLowerCase() || name.includes("@")) {
    redirect(`/c/${encodeURIComponent(name).replace("%40", "@")}`)
  }

  const communities = await findCommunities(query)

  return (
    <>
      <Link href="/" passHref>
        <h1>Search</h1>
      </Link>

      <Search defaultValue={query} />

      {communities.length ? (
        <ul className={styles.list}>
          {communities.map(community => (
            <li key={community.name}>
              <CommunityLink name={community.name}>
                {community.name}
              </CommunityLink>
              <small>
                {community.posts} {community.posts === 1 ? "post" : "posts"},{" "}
                {community.activePeople} active this month
                {community.isAdult && ", 18+"}
              </small>
            </li>
          ))}
        </ul>
      ) : (
        <p>No communities found</p>
      )}
    </>
  )
}
