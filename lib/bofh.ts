import { unstable_cache } from "next/cache"
import type { Community, Post } from "@/lib/lemmy"

/**
 * The Bastard Operator From Hell, from the archive of its author Simon Travaglia.
 * The stories are his, so show them unchanged and with his name. The newer ones
 * belong to The Register, so only link to those.
 */
export const bofh = "bofh@bofharchive.com"

// It does not answer over HTTPS
const site = "http://www.bofharchive.com"
const newerUrl = "https://www.theregister.com/offbeat/bofh/"

// The author asks for this in https://dl.packetstormsecurity.net/mag/bofh/bofhfaq.html
const credit =
  "The Bastard Operator From Hell is written by Simon Travaglia, who has the copyright. The stories are shown unchanged from bofharchive.com. In an FAQ from around 1995, the author wrote that the electronic rights are owned by Datamation magazine or its publishers."

// The author does not plan to add more
const episodesPerYear = [
  [1995, 15],
  [1996, 42],
  [1997, 40],
  [1998, 37],
  [1999, 27],
  [2000, 21],
]
const episodes = episodesPerYear.flatMap(([year, count]) =>
  Array.from({ length: count }, (_, index) => ({ year, episode: index + 1 })),
)
const episodesPerPage = 10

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
    edition: `${year}, episode ${episode}`,
    url,
    commentsUrl: url,
  }
}

// They do not change, so do not bother that server more than once a month. This
// caches the story and not the answer, which can also be a page with an error.
const getEpisode = unstable_cache(requestEpisode, ["bofh"], {
  revalidate: 30 * 24 * 3600,
})

export async function getEpisodes(cursor = "1"): Promise<Community | null> {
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
      })),
    ),
    numbered: { total: episodes.length, perPage: episodesPerPage },
    nextCursor: hasMore ? String(page + 1) : undefined,
    newerUrl: hasMore ? undefined : newerUrl,
    credit,
  }
}
