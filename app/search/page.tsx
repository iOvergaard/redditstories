import type { Metadata } from "next"
import Link from "next/link"
import { redirect } from "next/navigation"
import styles from "./Results.module.css"
import CommunityLink from "@/components/CommunityLink"
import Search from "@/components/Search"
import { findCommunities } from "@/lib/lemmy"
import { findPath, parseAddress } from "@/lib/search"

type Props = {
  searchParams: Promise<{ q?: string | string[] }>
}

export const metadata: Metadata = {
  title: "Search",
}

// Lemmy can take more than the ten seconds that Vercel allows by default
export const maxDuration = 30

export default async function Page({ searchParams }: Props) {
  const query = String((await searchParams).q ?? "").trim()
  if (!query) {
    redirect("/")
  }

  const path = findPath(query)
  if (path) {
    redirect(path)
  }

  const address = parseAddress(query)
  const isPost = /^\/(post|comment)\//.test(address?.pathname ?? "")
  const communities = isPost ? [] : await findCommunities(query)

  return (
    <>
      <Link href="/" prefetch={false}>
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
        <p>
          {isPost
            ? `Only posts on ${process.env.LEMMY_HOST} can be opened by their address`
            : "No communities found"}
        </p>
      )}
    </>
  )
}
