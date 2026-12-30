import type { Page } from "@playwright/test"
import {
  continueFromHome,
  expect,
  getAddress,
  getNextPageLink,
  expectScroll,
  getNumbers,
  getPlace,
  getRemembered,
  getScroll,
  getStoryInView,
  getTop,
  goToNextPage,
  nosleep,
  open,
  originalBofh,
  read,
  techSupport,
  test,
  waitForTwoLooks,
} from "./helpers"

// Who taps on "Next page" has finished the previous one, so the place moves right away

const archives = [
  { name: "BOFH", path: originalBofh },
  { name: "tech support", path: techSupport },
  { name: "an archive without numbers", path: nosleep },
]

for (const { name, path } of archives) {
  test(`closing the app after "Next page" continues there in ${name}`, async ({
    page,
    context,
  }) => {
    await open(page, path)
    const last = (await getNumbers(page)).at(-1)!
    await read(page, last, 200)
    await getNextPageLink(page).click()
    await page.waitForURL(/pageCursor=/)
    const [first] = await getNumbers(page)
    expect(first).not.toBe(last)
    await expect.poll(() => getScroll(page)).toBe(0)
    await page.close()

    const again = await context.newPage()
    await continueFromHome(again, path)
    await expect(again).toHaveURL(new RegExp(`pageCursor=.*#story-${first}$`))
    await waitForTwoLooks(again)
    expect(Math.abs(await getTop(again, first))).toBeLessThan(60)

    await read(again, first, 900)
  })
}

test("reading on over three pages remembers every story", async ({ page }) => {
  await open(page, getAddress(48))
  await read(page, 49)
  await read(page, 50)
  await goToNextPage(page, 51)
  await read(page, 53)
  await read(page, 75)
  await goToNextPage(page, 76)
  await read(page, 77)
  await expect(page).toHaveURL(/\?pageCursor=4#story-77$/)
})

test.describe("going back", () => {
  /** Reads near the end of the first page, and returns what going back restores */
  async function readUntil(page: Page, number: number, above: number) {
    await open(page, techSupport)
    await read(page, number, above)
    const { line = 0 } = (await getPlace(page))!
    return { line, scroll: await getScroll(page) }
  }

  async function goBack(page: Page, number: number) {
    await page.goBack()
    await expect(page).toHaveURL(new RegExp(`#story-${number}$`))
  }

  async function expectPlace(page: Page, number: number, line: number) {
    const place = await getPlace(page)
    expect(place?.href).toMatch(new RegExp(`#story-${number}$`))
    expect(Math.abs(place!.line! - line)).toBeLessThan(0.02)
    // Where the reader came from is only kept until the reader is reading
    expect(place?.previous).toBeUndefined()
  }

  test("restores the line, and going forward goes on again", async ({
    page,
  }) => {
    const { line, scroll } = await readUntil(page, 24, 300)
    await goToNextPage(page, 26)
    expect(await getRemembered(page)).toBe(26)

    await goBack(page, 24)
    await expectScroll(page, scroll)
    await expectPlace(page, 24, line)

    await page.goForward()
    await expect(page).toHaveURL(/#story-26$/)
    await expect.poll(() => getRemembered(page)).toBe(26)

    await goBack(page, 24)
    await waitForTwoLooks(page)
    await expectScroll(page, scroll)
    await expectPlace(page, 24, line)
  })

  test("restores the line of the last story", async ({ page }) => {
    const { line, scroll } = await readUntil(page, 25, 200)
    await goToNextPage(page, 26)
    await goBack(page, 25)
    await waitForTwoLooks(page)
    await expectScroll(page, scroll)
    await expectPlace(page, 25, line)
  })

  test("restores the place after three pages", async ({ page }) => {
    const { line, scroll } = await readUntil(page, 24, 300)
    await getNextPageLink(page).scrollIntoViewIfNeeded()
    const end = await getScroll(page)
    await goToNextPage(page, 26)
    await goToNextPage(page, 51)
    await goToNextPage(page, 76)
    expect(await getRemembered(page)).toBe(76)

    await goBack(page, 51)
    await goBack(page, 26)
    await goBack(page, 24)
    // The browser can be first, and return to where the reader tapped on the link
    await expectScroll(page, scroll, end)
    await expectPlace(page, 24, line)
  })

  test("keeps the later place when the reader was reading there", async ({
    page,
  }) => {
    await readUntil(page, 24, 300)
    await goToNextPage(page, 26)
    await read(page, 26, 1500)
    const place = await getPlace(page)
    expect(place?.previous).toBeUndefined()

    await goBack(page, 24)
    await waitForTwoLooks(page)
    expect(await getPlace(page)).toEqual(place)
  })

  test("remembers what is read after it", async ({ page }) => {
    await readUntil(page, 24, 300)
    await goToNextPage(page, 26)
    await goBack(page, 24)

    await read(page, 24, 1200)
    expect((await getPlace(page))?.previous).toBeUndefined()
  })

  test("and forward shows the same stories, also after a reload", async ({
    page,
  }) => {
    await open(page, originalBofh)
    await read(page, 10, 200)
    await goToNextPage(page, 11)

    await goBack(page, 10)
    await waitForTwoLooks(page)
    await expect(page).toHaveURL(/#story-10$/)
    expect(await getStoryInView(page)).toBe(10)

    await page.goForward()
    await expect(page).toHaveURL(/\?pageCursor=2#story-11$/)
    await page.reload()
    await waitForTwoLooks(page)
    expect(await getRemembered(page)).toBe(11)
  })
})
