import type { Metadata } from "next"
import Link from "next/link"
import SavedList from "@/components/SavedList"

export const metadata: Metadata = {
  title: "Saved stories",
}

export const dynamic = "force-static"

export default function Page() {
  return (
    <>
      <Link href="/" prefetch={false}>
        <h1>Saved stories</h1>
      </Link>
      <SavedList />
    </>
  )
}
