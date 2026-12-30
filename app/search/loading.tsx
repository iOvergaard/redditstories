import Spinner from "@/components/Spinner"
import Link from "next/link"

export default function Loading() {
  return (
    <>
      <Link href="/" prefetch={false}>
        <h1>Welcome to RedditStories!</h1>
      </Link>
      <Spinner />
    </>
  )
}
