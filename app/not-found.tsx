import Link from "next/link"

export default function NotFound() {
  return (
    <>
      <Link href="/" prefetch={false}>
        <h1>Not Found</h1>
      </Link>
      <p>Could not find requested resource</p>
      <p>
        <Link href="/" prefetch={false}>
          ← RedditStories
        </Link>
      </p>
    </>
  )
}
