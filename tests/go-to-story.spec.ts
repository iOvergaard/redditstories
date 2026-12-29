import { devices, type Page } from "@playwright/test"
import {
  expect,
  getAddress,
  getPlace,
  getRemembered,
  getShortcut,
  getStories,
  getStoryInView,
  goToStory,
  nosleep,
  open,
  read,
  startWithPlace,
  techSupport,
  test,
  tifu,
  waitForTwoLooks,
} from "./helpers"

async function expectStory(page: Page, number: number) {
  await expect(page).toHaveURL(getAddress(number))
  await expect.poll(() => getStoryInView(page)).toBe(number)
}

test.describe("going to a story by its number", () => {
  test("opens it and remembers it", async ({ page }) => {
    await open(page, techSupport)
    await goToStory(page, 312)
    await expectStory(page, 312)
    await expect
      .poll(async () => (await getPlace(page))?.position)
      .toBe("story 312 of 1,015")

    // On the same page, and the last one of all
    await goToStory(page, 320)
    await expectStory(page, 320)
    await goToStory(page, 1015)
    await expectStory(page, 1015)
    await expect.poll(() => getRemembered(page)).toBe(1015)
  })

  test("can be a mistake, so an earlier story waits for reading", async ({
    page,
  }) => {
    await startWithPlace(page, 1015)
    await open(page, getAddress(1015))
    await goToStory(page, 3)
    await expectStory(page, 3)
    await waitForTwoLooks(page)
    expect((await getPlace(page))?.position).toBe("story 1,015 of 1,015")

    await open(page, "/")
    await expect(getShortcut(page, techSupport)).toContainText("story 1,015 of")

    await page.goBack()
    await read(page, 4)
  })

  test("works on the first page", async ({ page }) => {
    await open(page, techSupport)
    await goToStory(page, 5)
    await expectStory(page, 5)
    await read(page, 7, 150)
    await read(page, 8, 150)
  })

  test("refuses a number that is too high", async ({ page }) => {
    await open(page, getAddress(312))
    await goToStory(page, 1016)
    const number = page.getByLabel("Go to story")
    await expect(number).toHaveJSProperty("validity.rangeOverflow", true)
    await expect(page).toHaveURL(getAddress(312))
  })

  for (const path of [nosleep, tifu]) {
    test(`is not possible without numbers, like in ${path}`, async ({
      page,
    }) => {
      await open(page, path)
      expect(await getStories(page).count()).toBeGreaterThan(20)
      await expect(page.getByLabel("Go to story")).toHaveCount(0)
    })
  }
})

test.describe("sending a place", () => {
  const address = getAddress(312)

  test("shares its address from a phone", async ({ page, baseURL }) => {
    // Chromium has no menu for sharing
    await page.addInitScript(() => {
      navigator.share = async data => {
        document.body.dataset.shared = data?.url
      }
    })
    await startWithPlace(page, 312)
    await open(page, "/")
    await page.getByRole("button", { name: "Send to another device" }).click()
    await expect(page.locator("body")).toHaveAttribute(
      "data-shared",
      new URL(address, baseURL).href,
    )
  })

  for (const device of ["iPad Mini", "Pixel 7"]) {
    test(`moves it to another device, like the ${device}`, async ({
      browser,
    }) => {
      const context = await browser.newContext(devices[device])
      const page = await context.newPage()
      await open(page, address)
      await expect
        .poll(async () => (await getPlace(page))?.position)
        .toBe("story 312 of 1,015")
      await context.close()
    })
  }

  test("copies its address on a computer", async ({ browser, baseURL }) => {
    const context = await browser.newContext({
      ...devices["Desktop Chrome"],
      permissions: ["clipboard-read", "clipboard-write"],
    })
    const page = await context.newPage()
    await page.addInitScript(() => {
      delete (Navigator.prototype as Partial<Navigator>).share
    })
    await startWithPlace(page, 312)
    await open(page, "/")
    await page.getByRole("button", { name: "Send to another device" }).click()
    await expect(
      page.getByRole("button", { name: "Link copied" }),
    ).toBeVisible()
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
      new URL(address, baseURL).href,
    )
    await context.close()
  })
})
