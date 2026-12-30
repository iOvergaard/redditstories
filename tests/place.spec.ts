import type { Page } from "@playwright/test"
import {
  goToStory,
  goToNextPage,
  continueFromHome,
  expect,
  expectScroll,
  getContinueLink,
  getNextPageLink,
  getNumbers,
  getPlace,
  getRemembered,
  getScroll,
  getShortcut,
  getStories,
  getStoryInView,
  getTop,
  nosleep,
  bofh,
  open,
  read,
  getAddress,
  scrollToStory,
  startWithPlace,
  techSupport,
  test,
  tifu,
  waitForTwoLooks,
} from "./helpers"

test("a new reader starts with the oldest story", async ({ page }) => {
  await open(page, "/")
  const shortcut = page.getByRole("listitem").first().getByRole("link")
  await expect(shortcut).toHaveText(/^Tech support tales/)
  await expect(page.getByText("Continues at")).toHaveCount(0)

  await shortcut.click()
  await expect(getStories(page)).toHaveCount(25)
  const first = getStories(page).first()
  await expect(first).toHaveAttribute("id", "story-1")
  await expect(first.getByRole("heading")).toContainText("Your servant stinks")
  await expect(page.getByText("Lemmit Bot")).toHaveCount(0)
})

test("the first page remembers the story without offering to continue", async ({
  page,
}) => {
  await open(page, techSupport)
  await read(page, 3)
  await read(page, 5)
  await expect(getContinueLink(page)).toHaveCount(0)
})

test("the shortcut names the story and continues there", async ({ page }) => {
  await open(page, techSupport)
  await read(page, 7, -50)
  const place = await getPlace(page)
  expect(place?.href).toBe(`${techSupport}#story-7`)

  await open(page, "/")
  await expect(getShortcut(page, techSupport)).toContainText(
    `Continues at story 7 of 1,015, “${place?.title}”`,
  )

  await continueFromHome(page, techSupport)
  await waitForTwoLooks(page)
  expect(await getStoryInView(page)).toBe(7)
  // Opening the page is not reading, so it does not change anything
  expect(await getPlace(page)).toEqual(place)
})

test("the shortcut continues at the same line", async ({ page }) => {
  await open(page, getAddress(28))
  await read(page, 33, 250)
  // Also when the reader goes on in the same story
  await read(page, 33, 340)
  const top = await getTop(page, 33)

  await continueFromHome(page, techSupport)
  await waitForTwoLooks(page)
  expect(Math.abs((await getTop(page, 33)) - top)).toBeLessThan(30)
  expect(await getRemembered(page)).toBe(33)
})

test("opening the app at a story continues at the same line", async ({
  page,
  context,
}) => {
  await open(page, getAddress(28))
  await read(page, 33, 340)
  const top = await getTop(page, 33)
  await page.close()

  const next = await context.newPage()
  await open(next, getAddress(33))
  await waitForTwoLooks(next)
  expect(Math.abs((await getTop(next, 33)) - top)).toBeLessThan(30)
})

test("a reload keeps the line", async ({ page }) => {
  await open(page, getAddress(28))
  await read(page, 33, 150)
  const scroll = await getScroll(page)

  await page.reload()
  await waitForTwoLooks(page)
  await expectScroll(page, scroll)
  expect(await getRemembered(page)).toBe(33)
})

test("going back from the home page keeps the line", async ({ page }) => {
  await open(page, getAddress(28))
  await read(page, 33, 150)
  const scroll = await getScroll(page)

  // The name of the community leads to the home page
  await page.getByRole("heading", { level: 1 }).click()
  await expect(getShortcut(page, techSupport)).toContainText("Continues at")
  await page.goBack()
  await expect(page).toHaveURL(/#story-33$/)
  await waitForTwoLooks(page)
  await expectScroll(page, scroll)
  expect(await getRemembered(page)).toBe(33)
})

for (const { name, address } of [
  { name: "with numbers", address: getAddress(28) },
  // Its first story starts higher, as there is no form to go to a number
  { name: "without numbers", address: nosleep },
]) {
  test(`going to the top of a page ${name} keeps the place`, async ({
    page,
  }) => {
    await open(page, address)
    const number = (await getNumbers(page))[4]
    await read(page, number)

    await page.evaluate(() => scrollTo(0, 0))
    await waitForTwoLooks(page)
    expect(await getRemembered(page)).toBe(number)
  })
}

test("a damaged place does not get in the way", async ({ page }) => {
  await page.goto("/saved")
  await page.evaluate(
    key => localStorage.setItem(key, "{oops"),
    `place:${techSupport}`,
  )

  await open(page, "/")
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(/^Welcome/)
  await open(page, techSupport)
  await expect(page.locator("#story-1")).toBeVisible()
  await read(page, 3)
})

test("communities with new stories do not remember a place", async ({
  page,
}) => {
  await open(page, tifu)
  await scrollToStory(page, (await getNumbers(page))[2])
  await waitForTwoLooks(page)
  expect(await getPlace(page)).toBeNull()

  await getNextPageLink(page).click()
  await expect(page).toHaveURL(/pageCursor=/)
  await waitForTwoLooks(page)
  expect(await getPlace(page)).toBeNull()
})

test.describe("starting again", () => {
  const archives = [
    { name: "tech support", path: techSupport, query: "?pageCursor=13" },
    { name: "nosleep", path: nosleep, query: "" },
    { name: "BOFH", path: bofh, query: "?pageCursor=4" },
  ]

  for (const { name, path, query } of archives) {
    test(`by accident loses nothing in ${name}`, async ({ page }) => {
      await open(page, path + query)
      await read(page, (await getNumbers(page))[3], -50)
      const place = await getPlace(page)

      await open(page, "/")
      const shortcut = getShortcut(page, path)
      await shortcut.getByRole("link", { name: "Start again" }).click()
      await expect(page).toHaveURL(/#top$/)
      await waitForTwoLooks(page)
      expect(await getScroll(page)).toBeLessThan(50)
      expect(await getPlace(page)).toEqual(place)

      await page.goBack()
      await expect(shortcut).toContainText("Continues at")
    })
  }

  test("replaces the place once the reader is reading", async ({ page }) => {
    await startWithPlace(page, 304)
    await open(page, "/")
    const shortcut = getShortcut(page, techSupport)
    await shortcut.getByRole("link", { name: "Start again" }).click()
    await expect(page).toHaveURL(/#top$/)

    await read(page, 3)
    await expect(getContinueLink(page)).toHaveCount(0)
  })
})

test.describe("a mistake can be undone", () => {
  async function expectWayBack(page: Page, number: number, to: number) {
    await open(page, "/")
    const shortcut = getShortcut(page, techSupport)
    await expect(shortcut).toContainText(`Continues at story ${number} of`)
    await shortcut.getByRole("link", { name: `Back to story ${to}` }).click()
    await expect(page).toHaveURL(getAddress(to))
    await waitForTwoLooks(page)
    expect(await getRemembered(page)).toBe(to)
    expect((await getPlace(page))?.skipped).toBeUndefined()
  }

  test("after starting again", async ({ page }) => {
    await open(page, getAddress(304))
    await read(page, 305, 200)
    const top = await getTop(page, 305)
    await open(page, `${techSupport}#top`)
    await read(page, 3)
    await read(page, 5)
    await expectWayBack(page, 5, 305)
    // Also at the same line
    expect(Math.abs((await getTop(page, 305)) - top)).toBeLessThan(30)
  })

  test("after entering a wrong number", async ({ page }) => {
    await open(page, techSupport)
    await read(page, 12)
    await goToStory(page, 112)
    await expect.poll(() => getRemembered(page)).toBe(112)
    await read(page, 113)
    await expectWayBack(page, 113, 12)
  })

  test("with the back button, after a wrong number", async ({ page }) => {
    await open(page, techSupport)
    await read(page, 12, 200)
    const place = await getPlace(page)
    await goToStory(page, 112)
    await expect.poll(() => getRemembered(page)).toBe(112)
    await page.goBack()
    await expect(page).toHaveURL(getAddress(12))
    await waitForTwoLooks(page)
    expect((await getPlace(page))?.href).toBe(place?.href)
  })

  test("but going on to the next page is not one", async ({ page }) => {
    await open(page, getAddress(24))
    await read(page, 25)
    await goToNextPage(page, 26)
    await read(page, 27)
    expect((await getPlace(page))?.skipped).toBeUndefined()
  })
})
