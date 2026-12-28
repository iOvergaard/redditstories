import CommunityLink from "@/components/CommunityLink"
import Search from "@/components/Search"
import links from "@/lib/links"
import Link from "next/link"
import styles from "./Home.module.css"

export const dynamic = "force-static"
export const revalidate = false

export default function Home() {
  return (
    <>
      <h1>Welcome to RedditStories!</h1>

      <Search />

      <p>
        <Link href="/saved" prefetch={false}>
          Saved stories
        </Link>
      </p>

      <ul className={styles.list}>
        {links.map(link => (
          <li key={link} className={styles.card}>
            <CommunityLink name={link}>{`/c/${link}`}</CommunityLink>
          </li>
        ))}
      </ul>
    </>
  )
}
