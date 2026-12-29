import type { Page } from "@playwright/test"
import {
  continueFromHome,
  expect,
  getAddress,
  getPlace,
  getStories,
  getStoryInView,
  goToNextPage,
  open,
  originalBofh,
  read,
  techSupport,
  test,
  tifu,
} from "./helpers"

// Saving gets four pages with everything on them, and tries again when that fails
test.slow()

// The browser reports every request without a connection
test.use({ expectedErrors: /^Failed to load resource/ })

async function save(page: Page) {
  await page.getByRole("button", { name: "Save for offline" }).click()
  await expect(page.getByRole("button", { name: "Update" })).toBeVisible({
    timeout: 60_000,
  })
}

test("a saved archive continues where the reader stopped", async ({
  page,
  context,
}) => {
  await open(page, `${techSupport}?pageCursor=3`)
  await read(page, 55, -50)
  await save(page)
  await page.goto("/saved")
  await expect(page.getByRole("listitem").getByRole("link")).toHaveAttribute(
    "href",
    getAddress(55),
  )
  await page.close()

  await context.setOffline(true)
  const offline = await context.newPage()
  await continueFromHome(offline, techSupport)
  await expect(offline).toHaveURL(getAddress(55))
  await expect.poll(() => getStoryInView(offline)).toBe(55)

  // It saved four pages, starting with the one that the reader was on
  for (const firstStory of [51, 76, 101, 126]) {
    if (firstStory > 51) {
      await goToNextPage(offline, firstStory)
    }
    await expect(getStories(offline)).toHaveCount(25)
    await read(offline, firstStory + 1)
  }
  expect((await getPlace(offline))?.href).toBe(getAddress(127))
})

test("the next page of a saved archive opens after losing the connection", async ({
  page,
  context,
}) => {
  await open(page, originalBofh)
  await save(page)
  await read(page, 10, 200)

  await context.setOffline(true)
  await goToNextPage(page, 11)
  expect((await getPlace(page))?.href).toBe(
    `${originalBofh}?pageCursor=2#story-11`,
  )

  // Others do not open, so the connection was really gone
  await page.goto(tifu)
  await expect(page.getByText("That page is not saved")).toBeVisible()
})
