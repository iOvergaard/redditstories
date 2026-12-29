import { expect, type Page, test as base } from "@playwright/test"
import type { Place } from "@/lib/place"

export { expect }

// Archives, which remember where the reader stopped. The first two show 25 stories on
// a page and those of BOFH show 10, and all of these have numbers.
export const techSupport = "/c/talesfromtechsupport@lemmit.online"
export const retail = "/c/talesfromretail@lemmit.online"
export const originalBofh = "/c/original@bofharchive.com"
export const bofh = "/c/bofh@bofharchive.com"
/** Without numbers */
export const nosleep = "/c/nosleep@lemmit.online"
/** Gets new stories, so it does not remember a place */
export const tifu = "/c/tifu"

type Options = {
  /** Errors in the browser that belong to the test, like those of a lost connection */
  expectedErrors?: RegExp
}

/** Every test also fails when there is an error in the browser */
export const test = base.extend<Options & { watchErrors: void }>({
  expectedErrors: [undefined, { option: true }],
  watchErrors: [
    async ({ context, expectedErrors }, runTest) => {
      const errors: string[] = []
      context.on("weberror", error => errors.push(error.error().message))
      context.on("console", message => {
        // Pictures come from Lemmy, which can fail without a mistake in the app
        const isPicture = message.location().url.includes("/_next/image?")
        if (message.type() === "error" && !isPicture) {
          errors.push(message.text())
        }
      })
      await runTest()
      expect(errors.filter(error => !expectedErrors?.test(error))).toEqual([])
    },
    { auto: true },
  ],
})

/** Opens an address and waits until its links and buttons work */
export async function open(page: Page, address: string) {
  await page.goto(address)
  // React adds this to an element once it has everything in it
  await page.waitForFunction(() =>
    Object.keys(document.querySelector("main") ?? {}).some(key =>
      key.startsWith("__reactProps"),
    ),
  )
}

/** The address of a tech support tale */
export function getAddress(number: number) {
  const page = Math.ceil(number / 25)
  return `${techSupport}${page > 1 ? `?pageCursor=${page}` : ""}#story-${number}`
}

export const getStories = (page: Page) => page.locator("article[id]")

/** The numbers of the stories on the page, or what Lemmy uses when it has none */
export function getNumbers(page: Page) {
  return getStories(page).evaluateAll(stories =>
    stories.map(story => Number(story.id.replace("story-", ""))),
  )
}

/** The story that the reader is looking at, a quarter from the top like in the app */
export function getStoryInView(page: Page) {
  return page.evaluate(() => {
    const story = document
      .elementFromPoint(innerWidth / 2, innerHeight / 4)
      ?.closest("article[id]")
    return Number(story?.id.replace("story-", ""))
  })
}

/** How far a story starts below the top of the screen, or above it when negative */
export function getTop(page: Page, number: number) {
  return page
    .locator(`#story-${number}`)
    .evaluate(story => Math.round(story.getBoundingClientRect().top))
}

export const getScroll = (page: Page) =>
  page.evaluate(() => Math.round(scrollY))

/** Waits until the page is within a line of one of these positions */
export async function expectScroll(page: Page, ...positions: number[]) {
  await expect
    .poll(async () => {
      const scroll = await getScroll(page)
      return Math.min(...positions.map(position => Math.abs(scroll - position)))
    })
    .toBeLessThan(30)
}

export const scrollToEnd = (page: Page) =>
  page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight))

/** Scrolls until so many pixels of the story are above the screen */
export async function scrollToStory(page: Page, number: number, above = 100) {
  await page
    .locator(`#story-${number}`)
    .evaluate(
      (story, above) =>
        scrollTo(0, story.getBoundingClientRect().top + scrollY + above),
      above,
    )
}

const getPath = (page: Page) => decodeURIComponent(new URL(page.url()).pathname)

/** What the app remembers for an archive, which is the one on the page by default */
export function getPlace(page: Page, path = getPath(page)) {
  return page.evaluate(
    (key): Place | null => JSON.parse(localStorage.getItem(key) ?? "null"),
    `place:${path}`,
  )
}

/** The number of the story that the app remembers */
export async function getRemembered(page: Page, path?: string) {
  const place = await getPlace(page, path)
  return place && Number(place.href.split("#story-")[1])
}

/** Scrolls into a story, and stays there until the app remembers the line */
export async function read(page: Page, number: number, above = 100) {
  await scrollToStory(page, number, above)
  await expect(async () => {
    expect(await getRemembered(page)).toBe(number)
    const { line = 0 } = (await getPlace(page))!
    const distance = await page
      .locator(`#story-${number}`)
      .evaluate((story, line) => {
        const { top, height } = story.getBoundingClientRect()
        return Math.abs(top + line * height - innerHeight / 4)
      }, line)
    // The app leaves out small movements
    expect(distance).toBeLessThan(21)
  }).toPass({ intervals: [200] })
}

/**
 * The app looks where the reader is every 1.5 seconds, and remembers a story that it
 * sees twice. So wait this long before checking that something stays the same. For
 * anything that should change, wait for the change instead.
 */
export const waitForTwoLooks = (page: Page) => page.waitForTimeout(3500)

/** Starts as someone who stopped at this tech support tale before */
export async function startWithPlace(page: Page, number: number) {
  const place: Place = {
    href: getAddress(number),
    title: `Story ${number}`,
    position: `story ${number.toLocaleString("en")} of 1,015`,
  }
  // Stories would replace it, and this page has none
  await page.goto("/saved")
  await page.evaluate(
    ([key, value]) => localStorage.setItem(key, value),
    [`place:${techSupport}`, JSON.stringify(place)],
  )
}

/** The part of the home page for a community */
export const getShortcut = (page: Page, path: string) =>
  page.getByRole("listitem").filter({ has: page.locator(`a[href^="${path}"]`) })

/** Opens an archive where the reader stopped, like someone who opens the app */
export async function continueFromHome(page: Page, path: string) {
  await open(page, "/")
  const shortcut = getShortcut(page, path)
  await expect(shortcut).toContainText("Continues at")
  await shortcut.getByRole("link").first().click()
  await expect(page).toHaveURL(/#story-\d+$/)
}

/** Shown above the stories when the reader was somewhere else */
export const getContinueLink = (page: Page) =>
  page.getByRole("link", { name: /^Continue at/ })

export const getNextPageLink = (page: Page) =>
  page.getByRole("link", { name: /^Next page/ })

/** Goes on to the next page, which moves the place to the first story there */
export async function goToNextPage(page: Page, firstStory: number) {
  await getNextPageLink(page).click()
  await expect(page).toHaveURL(new RegExp(`\\?.*#story-${firstStory}$`))
}

/** Goes to a story by its number, with the form at the top of the page */
export async function goToStory(page: Page, number: number) {
  await page.getByLabel("Go to story").fill(String(number))
  await page.getByRole("button", { name: "Go" }).click()
}

/** Lets a page take this long to arrive after a tap on a link */
export async function slowDown(page: Page, milliseconds = 3000) {
  await page.route(
    // Next.js adds this when it does not load the page in the normal way
    url => url.searchParams.has("_rsc"),
    async route => {
      await new Promise(resolve => setTimeout(resolve, milliseconds))
      // The reader can be gone by then
      await route.continue().catch(() => {})
    },
  )
}
