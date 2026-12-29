import type { Page } from "@playwright/test"
import { expect, open, test } from "./helpers"

const getWidth = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth)

for (const width of [320, 360]) {
  test.describe(`on a phone of ${width} pixels wide`, () => {
    test.use({ viewport: { width, height: 640 } })

    test("the home page fits", async ({ page }) => {
      await open(page, "/")
      expect(await getWidth(page)).toBe(width)
    })
  })
}

test("the home page fits with letters that are twice as large", async ({
  page,
}) => {
  await open(page, "/")
  await page.addStyleTag({
    content:
      "html, body { font-size: 36px !important; line-height: 56px !important }",
  })
  expect(await getWidth(page)).toBe(390)
})
