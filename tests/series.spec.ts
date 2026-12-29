import type { Page } from "@playwright/test"
import {
  bofh,
  expect,
  getPlace,
  getShortcut,
  getStories,
  getStoryInView,
  goToStory,
  open,
  originalBofh,
  read,
  test,
} from "./helpers"

/** Shown above every title, as the date of these stories is not known */
const getEditions = (page: Page) =>
  getStories(page).locator("header > p").allInnerTexts()

test("the home page has both series, in the order of reading", async ({
  page,
}) => {
  await open(page, "/")
  const shortcuts = page.getByRole("listitem")
  await expect(shortcuts.nth(2)).toHaveText(/^BOFH, the original stories/)
  await expect(shortcuts.nth(3)).toHaveText(/^BOFH, 1995 to 1999/)
})

test("the original stories lead to the next series", async ({ page }) => {
  await open(page, "/")
  await getShortcut(page, originalBofh).getByRole("link").click()
  await page.waitForURL(`**${originalBofh}`)
  await expect(getStories(page)).toHaveCount(10)
  const first = await getEditions(page)
  expect(first[0]).toBe("Story 1 · 1992 or earlier")
  expect(first[3]).toBe("Story 4 · between 1992 and 1995")
  await expect(page.locator("form")).toContainText("of 28")

  await goToStory(page, 28)
  await expect(page).toHaveURL(/\?pageCursor=3#story-28$/)
  await expect.poll(() => getStoryInView(page)).toBe(28)
  await expect(getStories(page)).toHaveCount(8)
  expect((await getEditions(page))[7]).toMatch(/^Story 28 ·/)

  // In the same tab, as it stays in the app
  const next = page.getByRole("link", { name: "Next series: 1995 to 1999" })
  await expect(next).not.toHaveAttribute("target")
  await next.click()
  await page.waitForURL(`**${bofh}`)
  expect((await getEditions(page))[0]).toBe("Story 1 · 1995, episode 1")
  await expect(page.locator("form")).toContainText("of 161")
})

test("the last story leads to the one that resolves its cliffhanger", async ({
  page,
}) => {
  await open(page, `${bofh}?pageCursor=17`)
  expect(await getEditions(page)).toEqual(["Story 161 · 1999, episode 27"])
  const next = page.getByRole("link", { name: "Continues on The Register" })
  await expect(next).toHaveAttribute(
    "href",
    /\/2000\/05\/09\/bofh-returns-from-the-dead\/1134859$/,
  )
  await expect(next).toHaveAttribute("target", "_blank")
})

test("each series has its own place", async ({ page }) => {
  await open(page, `${originalBofh}#story-3`)
  await read(page, 3, 700)
  expect(await getPlace(page, bofh)).toBeNull()

  await open(page, "/")
  await expect(getShortcut(page, originalBofh)).toContainText("story 3 of 28")
  await expect(getShortcut(page, bofh)).not.toContainText("Continues at")
})

// The author asks for this on every page. These are the pages that other tests open as
// well, as the site of the author is small.
for (const [path, pages] of [
  [originalBofh, [1, 2, 3]],
  [bofh, [1, 2, 4, 17]],
] as const) {
  test(`every page credits the author in ${path}`, async ({ page }) => {
    for (const number of pages) {
      await page.goto(`${path}?pageCursor=${number}`)
      await expect(
        page.getByText("written by Simon Travaglia, who has the copyright"),
      ).toBeVisible()
      await expect(
        page.getByText("the electronic rights are owned by Datamation"),
      ).toBeVisible()
      const authors = getStories(page).locator("> footer")
      await expect(authors).not.toHaveCount(0)
      for (const author of await authors.all()) {
        await expect(author).toContainText("© Simon Travaglia")
      }
      await expect(authors).toHaveCount(await getStories(page).count())
    }
  })
}
