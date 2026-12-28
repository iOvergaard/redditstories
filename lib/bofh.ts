import { unstable_cache } from "next/cache"
import type { Community, Post } from "@/lib/lemmy"

/**
 * The Bastard Operator From Hell, from the archive of its author Simon Travaglia.
 * The stories are his, so show them unchanged and with his name. The newer ones
 * belong to The Register, so only link to those.
 */
export const bofh = "bofh@bofharchive.com"
/** Those from before "The Bastard Operator From Hell is back..." */
export const originalBofh = "original@bofharchive.com"

// It does not answer over HTTPS
const site = "http://www.bofharchive.com"

// The author asks for this in https://dl.packetstormsecurity.net/mag/bofh/bofhfaq.html
const credit =
  "The Bastard Operator From Hell is written by Simon Travaglia, who has the copyright. The stories are shown unchanged from bofharchive.com. In an FAQ from around 1995, the author wrote that the electronic rights are owned by Datamation magazine or its publishers."

/** Each starts over, with other people in another place, so do not number them on */
type Series = {
  /** How many episodes each year has. The author does not plan to add more. */
  episodesPerYear: [year: number, count: number][]
  /** Shown instead of the year and the number of the episode */
  edition?: string
  credit: string
  newer: Community["newer"]
}

const allSeries = new Map<string, Series>([
  [
    // The archive has these under 2000. The first was posted to alt.tasteless on
    // 9 June 1992, and the author wrote in that FAQ that the last is from December 1995.
    originalBofh,
    {
      episodesPerYear: [[2000, 21]],
      edition: "between 1992 and 1995",
      credit: `${credit} That archive has these under the year 2000, but they are the original stories, which began on Usenet in 1992.`,
      newer: { href: `/c/${bofh}`, title: "Next series: 1995 to 1999" },
    },
  ],
  [
    bofh,
    {
      episodesPerYear: [
        [1995, 15],
        [1996, 42],
        [1997, 40],
        [1998, 37],
        [1999, 27],
      ],
      credit,
      newer: {
        href: "https://www.theregister.com/offbeat/bofh/",
        title: "Next series: The Register, from 2000",
      },
    },
  ],
])
const episodesPerPage = 10

export function isBofh(name: string) {
  return allSeries.has(name)
}

async function requestEpisode(year: number, episode: number): Promise<Post> {
  const file = `${year < 2000 ? `${year % 100}-` : year}${String(episode).padStart(2, "0")}`
  const url = `${site}/${year}/bastard${file}.html`
  const response = await fetch(url, { cache: "no-store" })
  if (!response.ok) {
    throw new Error(`Request for ${url} failed with status ${response.status}`)
  }

  const html = await response.text()
  // Some have a mistake in these tags, or an empty title before the real one
  const parts =
    /<h2[^>]*>([^<]+)<\/h[r2]>(.*?)(?:<a [^>]*href="[^"]*index|<script)/is
  const [, title, story] = parts.exec(html) ?? []
  if (!story) {
    throw new Error(`No story found in ${url}`)
  }

  return {
    id: year * 100 + episode,
    title: title.trim().replaceAll("&amp;", "&").replaceAll("&eacute;", "é"),
    // An empty line would end the HTML and start Markdown
    text: story
      .replace(/<a [^>]*href="\d{4}\.html".*/is, "")
      .replace(/\n\s*\n/g, "\n"),
    author: "© Simon Travaglia",
    url,
    commentsUrl: url,
  }
}

// They do not change, so do not bother that server more than once a month. This
// caches the story and not the answer, which can also be a page with an error.
const getEpisode = unstable_cache(requestEpisode, ["bofh"], {
  revalidate: 30 * 24 * 3600,
})

export async function getEpisodes(
  name: string,
  cursor = "1",
): Promise<Community | null> {
  const series = allSeries.get(name)
  if (!series) {
    return null
  }

  const episodes = series.episodesPerYear.flatMap(([year, count]) =>
    Array.from({ length: count }, (_, index) => ({ year, episode: index + 1 })),
  )
  const page = Number(cursor)
  const start = (page - 1) * episodesPerPage
  const shown = episodes.slice(start, start + episodesPerPage)
  if (!(page >= 1) || !shown.length) {
    return null
  }

  const hasMore = start + episodesPerPage < episodes.length
  return {
    posts: await Promise.all(
      shown.map(async ({ year, episode }, index) => ({
        ...(await getEpisode(year, episode)),
        number: start + index + 1,
        edition: series.edition ?? `${year}, episode ${episode}`,
      })),
    ),
    numbered: { total: episodes.length, perPage: episodesPerPage },
    nextCursor: hasMore ? String(page + 1) : undefined,
    newer: hasMore ? undefined : series.newer,
    credit: series.credit,
  }
}
