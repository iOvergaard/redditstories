import type { Page } from "@playwright/test"
import {
  continueFromHome,
  expect,
  getAddress,
  getNextPageLink,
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
test.use({ expectedErrors: /^(Failed to load resource|Could not save)/ })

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

  // It opens by itself later, which needs its address
  await expect(page).toHaveURL(tifu)
  await context.setOffline(false)
  await expect(getStories(page).first()).toBeVisible()
  await expect(page).toHaveURL(tifu)
})

test("the collage of a saved community shows the saved list", async ({
  page,
  context,
}) => {
  await open(page, "/c/pics")
  await page.getByRole("link", { name: "Show as a collage" }).click()
  await expect(getStories(page)).toHaveCount(0)
  await save(page)
  await context.setOffline(true)

  // The app remembers the collage, but only has the list
  await page.goto("/c/pics")
  await expect(getStories(page)).not.toHaveCount(0)
  // The address is the same before and after the tap, so wait for the page
  const isLoaded = page.waitForEvent("load")
  await page.getByRole("link", { name: "Show as a collage" }).click()
  await isLoaded
  await expect(getStories(page)).not.toHaveCount(0)
  await expect(page).toHaveURL("/c/pics")

  await page.goto("/saved")
  await page.getByRole("listitem").getByRole("link").click()
  await expect(page).toHaveURL("/c/pics")
  await expect(getStories(page)).not.toHaveCount(0)

  // The app does not try the connection again for five seconds
  await context.setOffline(false)
  await expect(async () => {
    await page.goto("/c/pics")
    await expect(getStories(page)).toHaveCount(0, { timeout: 1000 })
  }).toPass()
})

test("saving goes on while the reader opens the next page", async ({
  page,
}) => {
  await open(page, techSupport)
  // Not for the tap on the link, which has _rsc in its address
  await page.route(
    url => url.pathname === techSupport && !url.searchParams.has("_rsc"),
    async route => {
      await new Promise(resolve => setTimeout(resolve, 5000))
      await route.continue()
    },
  )
  await page.getByRole("button", { name: "Save for offline" }).click()
  await getNextPageLink(page).click()
  await expect(page).toHaveURL(/pageCursor=2/)
  // A second one at the same time removed both
  // Next.js has an empty one as well
  const status = page.getByRole("status").filter({ hasText: /./ })
  await expect(status).toHaveText(/^Saving/)
  await expect(
    page.getByRole("button", { name: "Save for offline" }),
  ).toBeDisabled()

  await expect(status).toHaveText("Saved for offline", { timeout: 60_000 })
  await expect(page.getByRole("button", { name: "Update" })).toBeEnabled()
  await page.goto("/saved")
  await expect(page.getByRole("listitem")).toHaveCount(1)
})

test("the saved stories show what is being saved", async ({ page }) => {
  await open(page, techSupport)
  await page.route(
    url => url.pathname === techSupport && !url.searchParams.has("_rsc"),
    async route => {
      await new Promise(resolve => setTimeout(resolve, 4000))
      await route.continue()
    },
  )
  await page.getByRole("button", { name: "Save for offline" }).click()
  await page.getByRole("heading", { level: 1 }).click()
  await page.getByRole("link", { name: "Saved stories" }).click()
  await expect(page.getByText(/tech.*: Saving page/)).toBeVisible()
  await expect(page.getByText("Nothing is saved yet")).toHaveCount(0)
  await expect(page.getByRole("listitem")).toHaveCount(1, { timeout: 60_000 })
})

test("a failed update keeps the older copy and says so", async ({
  page,
  context,
}) => {
  await open(page, techSupport)
  await save(page)
  await context.setOffline(true)
  await page.getByRole("button", { name: "Update" }).click()
  await expect(
    page.getByText("The connection was lost. The older copy is still there."),
  ).toBeVisible({ timeout: 30_000 })
  await expect(page.getByRole("button", { name: "Try again" })).toBeEnabled()

  await page.goto("/saved")
  page.on("dialog", dialog => dialog.dismiss())
  await page.getByRole("button", { name: "Remove" }).click()
  await expect(page.getByRole("listitem")).toHaveCount(1)
})
