"use client"

import Link from "next/link"
import CommunityLink from "@/components/CommunityLink"
import { forgetPlace, usePlace } from "@/lib/place"

type Props = {
  name: string
}

/** Opens an archive where the reader stopped */
export default function ArchiveLink({ name }: Props) {
  const path = `/c/${name}`
  const place = usePlace(path)
  return (
    <>
      <CommunityLink name={name} href={place?.href}>
        {path}
      </CommunityLink>
      {place && (
        <small>
          Continues at “{place.title}”.{" "}
          <Link href={path} prefetch={false} onClick={() => forgetPlace(path)}>
            Start again
          </Link>
        </small>
      )}
    </>
  )
}
