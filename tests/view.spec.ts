import type { Page } from "@playwright/test"
import {
  continueFromHome,
  expect,
  getAddress,
  getNextPageLink,
  getStories,
  open,
  read,
  startWithPlace,
  techSupport,
  test,
  tifu,
} from "./helpers"

const pics = "/c/pics"
const search = "/search?q=pics"

const getResult = (page: Page) =>
  page.getByRole("listitem").getByRole("link", { name: /^pics\s/ })

const getTiles = (page: Page) => page.locator("li a[id^=tile-]")

/** Both have the same address, so this looks at what the page shows */
async function expectView(page: Page, view: "list" | "collage", path = pics) {
  await expect(
    page.getByRole("link", {
      name: `Show as a ${view === "list" ? "collage" : "list"}`,
    }),
  ).toBeVisible()
  const [shown, hidden] =
    view === "list"
      ? [getStories(page), getTiles(page)]
      : [getTiles(page), getStories(page)]
  await expect(shown).not.toHaveCount(0)
  await expect(hidden).toHaveCount(0)
  await expect(page).toHaveURL(path)
}

async function show(page: Page, view: "list" | "collage", path = pics) {
  await page.getByRole("link", { name: `Show as a ${view}` }).click()
  await expectView(page, view, path)
}

test.describe("the app remembers how the reader looked at a community", () => {
  test("from the search results and for its address", async ({ page }) => {
    await open(page, search)
    await getResult(page).click()
    await expectView(page, "list")
    await show(page, "collage")
    // Switching is not a step of its own
    await page.goBack()
    await expect(page).toHaveURL(search)
    await getResult(page).click()
    await expectView(page, "collage")
    await page.reload()
    await expectView(page, "collage")

    await page.goto("/saved")
    await page.goBack()
    await expectView(page, "collage")
    await page.goto("/saved")
    await open(page, pics)
    await expectView(page, "collage")

    // Others stay as they were
    await open(page, tifu)
    await expectView(page, "list", tifu)

    await open(page, pics)
    await show(page, "list")
    await page.goto("/saved")
    await page.goBack()
    await expectView(page, "list")
    await page.reload()
    await expectView(page, "list")
  })

  test("also after a refresh", async ({ page }) => {
    await open(page, `${pics}?view=collage`)
    await expectView(page, "collage")
    const isRefreshed = page.waitForResponse(/view=collage&_rsc/)
    await page.getByRole("link", { name: "Refresh" }).click()
    await isRefreshed
    await expectView(page, "collage")
  })

  test("and not what the app prepares for later", async ({ page }) => {
    await open(page, `${pics}?view=collage`)
    // The server makes the next page when the reader comes close to the link
    const isPrepared = page.waitForResponse(
      response => response.request().method() === "HEAD",
    )
    await getNextPageLink(page).scrollIntoViewIfNeeded()
    await show(page, "list")
    await isPrepared
    await page.reload()
    await expectView(page, "list")
  })

  test("also on its next page", async ({ page }) => {
    await open(page, pics)
    await show(page, "collage")
    await getNextPageLink(page).click()
    await expect(page).toHaveURL(/\/c\/pics\?pageCursor=\w+$/)
    const address = page.url()
    await expectView(page, "collage", address)
    await show(page, "list", address)
    await page.goBack()
    await expect(page).toHaveURL(pics)
  })

  test("without getting the list first", async ({ page }) => {
    await open(page, pics)
    await show(page, "collage")
    await open(page, search)
    const answers: string[] = []
    page.on("response", async response => {
      const isDownload = response.request().method() === "GET"
      if (isDownload && new URL(response.url()).pathname === pics) {
        answers.push(await response.text())
      }
    })
    await getResult(page).click()
    await expectView(page, "collage")
    expect(answers).toHaveLength(1)
    expect(answers[0]).toContain('"isCollage":true')
  })

  test("but a story of an archive is always in the list", async ({ page }) => {
    await startWithPlace(page, 33)
    await open(page, `${techSupport}?view=collage`)
    await expect(page).toHaveURL(techSupport)

    // This one was sent or saved
    await page.goto(getAddress(33))
    await expectView(page, "list", getAddress(33))

    await open(page, `${techSupport}?view=collage`)
    await continueFromHome(page, techSupport)
    await expectView(page, "list", getAddress(33))
    await read(page, 34)

    await open(page, `${techSupport}?view=collage`)
    await page.getByLabel("Go to story").fill("40")
    await page.getByRole("button", { name: "Go", exact: true }).click()
    await expectView(page, "list", getAddress(40))
  })

  test.describe("and before the scripts have arrived", () => {
    test.use({ expectedErrors: /^Failed to load resource/ })

    test("a tap shows the other view", async ({ page }) => {
      await page.route("**/_next/static/**", route => route.abort())
      await page.goto(pics)
      await page.getByRole("link", { name: "Show as a collage" }).click()
      await expect(getTiles(page)).not.toHaveCount(0)
      await page.goto(pics)
      await expect(getTiles(page)).not.toHaveCount(0)
      await page.getByRole("link", { name: "Show as a list" }).click()
      await expect(getStories(page)).not.toHaveCount(0)
      await page.goto(pics)
      await expect(getStories(page)).not.toHaveCount(0)
    })
  })
})

test.describe("the Esc key", () => {
  test("closes a picture, and then goes back to the search results", async ({
    page,
  }) => {
    await open(page, search)
    await getResult(page).click()
    await expectView(page, "list")
    await show(page, "collage")
    await getTiles(page).nth(2).click()
    await expect(page.getByRole("dialog")).toBeVisible()

    await page.keyboard.press("Escape")
    await expect(page.getByRole("dialog")).toHaveCount(0)
    await expectView(page, "collage")
    await page.keyboard.press("Escape")
    await expect(page).toHaveURL(search)

    // The page before it does not belong to the app
    await page.keyboard.press("Escape")
    await page.waitForTimeout(500)
    await expect(page).toHaveURL(search)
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
