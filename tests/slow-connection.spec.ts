import {
  bofh,
  expect,
  getNextPageLink,
  getNumbers,
  getPlace,
  getStoryInView,
  nosleep,
  open,
  originalBofh,
  read,
  scrollToEnd,
  scrollToStory,
  slowDown,
  techSupport,
  test,
  waitForTwoLooks,
} from "./helpers"

// The app looks where the reader is every 1.5 seconds and puts that story in the
// address. When it does so while the next page is on its way, Next.js can forget what
// the reader tapped on. So these tests tap at different moments.

/** Enough for a slow page to arrive */
const patience = { timeout: 10_000 }

for (const wait of [200, 900, 1600, 2400, 3200]) {
  test(`a tap ${wait} ms after scrolling opens the next series`, async ({
    page,
  }) => {
    await open(page, `${originalBofh}?pageCursor=3`)
    await slowDown(page)
    await scrollToEnd(page)
    await page.waitForTimeout(wait)
    await page.getByRole("link", { name: /^Next series/ }).click()
    await page.waitForURL(`**${bofh}`, patience)
  })
}

for (const wait of [300, 1500]) {
  test(`a tap on "Next page" after ${wait} ms works, and so does going back`, async ({
    page,
  }) => {
    await open(page, originalBofh)
    await slowDown(page)
    await scrollToEnd(page)
    await page.waitForTimeout(wait)
    await getNextPageLink(page).click()
    await page.waitForURL(/pageCursor=2/, patience)

    await page.goBack()
    await expect(page).toHaveURL(/#story-10$/)
    await waitForTwoLooks(page)
    expect(await getStoryInView(page)).toBe(10)
  })
}

for (const wait of [1200, 2400]) {
  test(`going to a number after ${wait} ms works, and so does going back`, async ({
    page,
  }) => {
    await open(page, originalBofh)
    await slowDown(page)
    await scrollToStory(page, 2, 300)
    await page.waitForTimeout(wait)
    // Without scrolling to the form, which would stop the app from remembering
    await page.getByLabel("Go to story").evaluate((input: HTMLInputElement) => {
      input.value = "25"
      input.form?.requestSubmit()
    })
    await page.waitForURL(/pageCursor=3#story-25$/, patience)

    await page.goBack()
    await expect(page).toHaveURL(/#story-2$/)
    await waitForTwoLooks(page)
    expect(await getStoryInView(page)).toBe(2)
  })
}

for (const { name, path, story } of [
  { name: "BOFH", path: originalBofh, story: 10 },
  { name: "tech support", path: techSupport, story: 24 },
  { name: "an archive without numbers", path: nosleep, story: undefined },
]) {
  test(`closing the app as soon as the next page shows continues there in ${name}`, async ({
    page,
    context,
  }) => {
    await open(page, path)
    await slowDown(page)
    await read(page, story ?? (await getNumbers(page)).at(-1)!, 200)
    await getNextPageLink(page).click()
    await page.waitForURL(/pageCursor=/, patience)
    const [first] = await getNumbers(page)
    await page.close()

    const other = await context.newPage()
    await other.goto("/saved")
    expect((await getPlace(other, path))?.href).toMatch(
      new RegExp(`pageCursor=.*#story-${first}$`),
    )
  })
}
