"use client"

import Link from "next/link"
import CommunityLink from "@/components/CommunityLink"
import SendPlace from "@/components/SendPlace"
import { setPlace, usePlace } from "@/lib/place"
import { withView } from "@/lib/view"

type Props = {
  name: string
  title?: string
}

/** Opens an archive where the reader stopped */
export default function ArchiveLink({ name, title }: Props) {
  const path = `/c/${name}`
  const place = usePlace(path)
  const skipped = place?.skipped
  return (
    <>
      <CommunityLink name={name} href={place && withView(place.href, "list")}>
        {title ?? path}
      </CommunityLink>
      {place && (
        <small>
          <CommunityLink name={name} href={withView(place.href, "list")}>
            Continues at {place.position && `${place.position}, `}“{place.title}
            ”
          </CommunityLink>
          <br />
          {/* Keeps the place until the reader is reading again, see ReadingPlace */}
          <Link href={withView(`${path}#top`, "list")} prefetch={false}>
            Start again
          </Link>
          &nbsp;|&nbsp;
          <SendPlace href={place.href} />
          {skipped && (
            <>
              <br />
              <Link
                href={withView(skipped.href, "list")}
                prefetch={false}
                onClick={() => setPlace(path, skipped)}
              >
                Back to{" "}
                {skipped.position?.split(" of ")[0] ?? `“${skipped.title}”`}
              </Link>
            </>
          )}
        </small>
      )}
    </>
  )
}
