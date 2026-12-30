import type { Page } from "@playwright/test"
import {
  expect,
  getAddress,
  getStories,
  open,
  read,
  startWithPlace,
  continueFromHome,
  techSupport,
  test,
  tifu,
} from "./helpers"

const list = "/c/pics"
const collage = "/c/pics?view=collage"

const show = (page: Page, view: "list" | "collage") =>
  page.getByRole("link", { name: `Show as a ${view}` }).click()

const getResult = (page: Page) =>
  page.getByRole("listitem").getByRole("link", { name: /^pics\s/ })

test.describe("the app remembers how the reader looked at a community", () => {
  test("in the search results and for its address", async ({ page }) => {
    await open(page, "/search?q=pics")
    await expect(getResult(page)).toHaveAttribute("href", list)
    await getResult(page).click()
    await expect(page).toHaveURL(list)
    await show(page, "collage")
    await expect(page).toHaveURL(collage)

    await open(page, "/search?q=pics")
    await expect(getResult(page)).toHaveAttribute("href", collage)
    await page.goto(list)
    await expect(page).toHaveURL(collage)
    // The list is not in between
    await page.goBack()
    await expect(page).toHaveURL("/search?q=pics")

    // Others stay as they were
    await open(page, tifu)
    await expect(page).toHaveURL(tifu)
    await expect(getStories(page)).not.toHaveCount(0)

    await open(page, collage)
    await show(page, "list")
    await expect(page).toHaveURL(list)
    await page.goto("/saved")
    await open(page, list)
    await expect(page).toHaveURL(list)
  })

  test("but the back button and a reload show what was there", async ({
    page,
  }) => {
    await open(page, list)
    await show(page, "collage")
    await expect(page).toHaveURL(collage)
    await page.goBack()
    await expect(page).toHaveURL(list)
    await page.reload()
    await expect(page.locator("article[id]").first()).toBeVisible()
    await expect(page).toHaveURL(list)
  })

  test("but an archive still continues at the story", async ({ page }) => {
    await startWithPlace(page, 33)
    await open(page, getAddress(33))
    await show(page, "collage")
    await expect(page).toHaveURL(/view=collage/)

    await continueFromHome(page, techSupport)
    await expect(page).toHaveURL(getAddress(33))
    await read(page, 34)
  })

  test.describe("and before the scripts have arrived", () => {
    test("a tap on the list shows the list", async ({ page }) => {
      await open(page, list)
      await show(page, "collage")
      await expect(page).toHaveURL(collage)
      await page.route("**/_next/static/**", route => route.abort())
      await page.goto(collage)
      await show(page, "list")
      await expect(page).toHaveURL(list)
      await expect(getStories(page)).not.toHaveCount(0)
    })
    test.use({ expectedErrors: /^Failed to load resource/ })
  })
})

test.describe("the Esc key", () => {
  test("closes a picture, and then goes back to the search results", async ({
    page,
  }) => {
    await open(page, "/search?q=pics")
    await getResult(page).click()
    await show(page, "collage")
    await expect(page).toHaveURL(collage)
    await page.locator("li a[id^=tile-]").nth(2).click()
    await expect(page.getByRole("dialog")).toBeVisible()

    await page.keyboard.press("Escape")
    await expect(page.getByRole("dialog")).toHaveCount(0)
    await expect(page).toHaveURL(collage)
    await page.keyboard.press("Escape")
    await expect(page).toHaveURL(list)
    await page.keyboard.press("Escape")
    await expect(page).toHaveURL("/search?q=pics")

    // The page before it does not belong to the app
    await page.keyboard.press("Escape")
    await page.waitForTimeout(500)
    await expect(page).toHaveURL("/search?q=pics")
  })

  test("does not go back while typing", async ({ page }) => {
    await open(page, "/")
    await page.goto("/saved")
    await open(page, techSupport)
    await page.getByLabel("Go to story").fill("31")
    await page.keyboard.press("Escape")
    await page.waitForTimeout(500)
    await expect(page).toHaveURL(techSupport)
  })
})
