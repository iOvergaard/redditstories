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
// Made by a fan, for the early stories that the author's archive does not have
const fanSite = "https://bofh.bjash.com"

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

async function requestEarlyStory(file: string): Promise<Omit<Post, "id">> {
  const url = `${fanSite}/bofh/${file}.html`
  const response = await fetch(url, { cache: "no-store" })
  if (!response.ok) {
    throw new Error(`Request for ${url} failed with status ${response.status}`)
  }

  const html = await response.text()
  const parts =
    /<em><strong>([^<]+)<\/strong>.*?<hr noshade>(.*)<hr noshade>\s*<p align=center>/is
  const [, title, story] = parts.exec(html) ?? []
  if (!story) {
    throw new Error(`No story found in ${url}`)
  }

  return {
    title: title.trim(),
    // An empty line would end the HTML and start Markdown
    text: story.replace(/\s*[\r\n]\s*/g, "\n"),
    author: "© Simon Travaglia",
    url,
    commentsUrl: url,
  }
}

const getEarlyStory = unstable_cache(requestEarlyStory, ["bofh-early"], {
  revalidate: 30 * 24 * 3600,
})

type Story = {
  /** Shown instead of a date, which is not known */
  edition: string
  getPost: () => Promise<Omit<Post, "id">>
}

/** From the author's archive. The author does not plan to add more. */
function episodes(
  year: number,
  first: number,
  last: number,
  edition?: string,
): Story[] {
  return Array.from({ length: last - first + 1 }, (_, index) => {
    const episode = first + index
    return {
      edition: edition ?? `${year}, episode ${episode}`,
      getPost: () => getEpisode(year, episode),
    }
  })
}

function earlyStories(edition: string, ...files: string[]): Story[] {
  return files.map(file => ({ edition, getPost: () => getEarlyStory(file) }))
}

// The author asks for this in https://dl.packetstormsecurity.net/mag/bofh/bofhfaq.html
const getCredit = (source: string) =>
  `The Bastard Operator From Hell is written by Simon Travaglia, who has the copyright. The stories are shown unchanged from ${source}. In an FAQ from around 1995, the author wrote that the electronic rights are owned by Datamation magazine or its publishers.`

/** Apart, as the author's archive has the oldest stories after the newest */
type Series = {
  stories: Story[]
  credit: string
  newer: Community["newer"]
}

// The first with this name was posted to alt.tasteless on 9 June 1992, and the
// author wrote in that FAQ that the last is from December 1995
const beforeBofh = "1992 or earlier"
const original = "between 1992 and 1995"

const allSeries = new Map<string, Series>([
  [
    originalBofh,
    {
      // In the order of the fan's archive. The author's has the others under 2000.
      stories: [
        ...earlyStories(beforeBofh, "genesis1", "genesis2", "genesis3"),
        ...episodes(2000, 1, 13, original),
        ...earlyStories(original, "bsmh1", "bsmh2"),
        ...episodes(2000, 14, 15, original),
        ...earlyStories(original, "bofb1", "bofb2"),
        ...episodes(2000, 16, 21, original),
      ],
      credit: `${getCredit("bofharchive.com, and seven that are not there from bofh.bjash.com")} The author's archive has the others under the year 2000, but these are the original stories, which began on Usenet.`,
      newer: { href: `/c/${bofh}`, title: "Next series: 1995 to 1999" },
    },
  ],
  [
    bofh,
    {
      stories: [
        ...episodes(1995, 1, 15),
        ...episodes(1996, 1, 42),
        ...episodes(1997, 1, 40),
        ...episodes(1998, 1, 37),
        ...episodes(1999, 1, 27),
      ],
      credit: getCredit("bofharchive.com"),
      newer: {
        // The last story ends with a cliffhanger, and this one resolves it
        href: "https://www.theregister.com/offbeat/2000/05/09/bofh-returns-from-the-dead/1134859",
        title: "Continues on The Register",
      },
    },
  ],
])
const storiesPerPage = 10

export function isBofh(name: string) {
  return allSeries.has(name)
}

export async function getEpisodes(
  name: string,
  cursor = "1",
): Promise<Community | null> {
  const series = allSeries.get(name)
  const page = Number(cursor)
  const start = (page - 1) * storiesPerPage
  const shown = series?.stories.slice(start, start + storiesPerPage)
  if (!series || !(page >= 1) || !shown?.length) {
    return null
  }

  const total = series.stories.length
  const hasMore = start + storiesPerPage < total
  return {
    posts: await Promise.all(
      shown.map(async ({ edition, getPost }, index) => ({
        ...(await getPost()),
        id: start + index + 1,
        number: start + index + 1,
        edition,
      })),
    ),
    numbered: { total, perPage: storiesPerPage },
    nextCursor: hasMore ? String(page + 1) : undefined,
    newer: hasMore ? undefined : series.newer,
    credit: series.credit,
  }
}
