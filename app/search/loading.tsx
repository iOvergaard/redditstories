import Spinner from "@/components/Spinner"
import Link from "next/link"

export default function Loading() {
  return (
    <>
      <Link href="/" passHref>
        <h1>Welcome to RedditStories!</h1>
      </Link>
      <Spinner />
    </>
  )
}
