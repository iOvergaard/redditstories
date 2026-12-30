import {
  expect,
  getAddress,
  getContinueLink,
  getNextPageLink,
  getPlace,
  getRemembered,
  getStoryInView,
  getTop,
  open,
  read,
  scrollToStory,
  startWithPlace,
  techSupport,
  test,
  waitForTwoLooks,
} from "./helpers"

test.describe("a link to a story", () => {
  test("moves the place when the story is later", async ({ page }) => {
    await startWithPlace(page, 12)
    await open(page, getAddress(312))
    await expect.poll(() => getRemembered(page)).toBe(312)
  })

  test("is remembered when there is no place yet", async ({ page }) => {
    // The first story of a page starts at the top, where nobody is reading yet
    await open(page, getAddress(26))
    await expect.poll(() => getRemembered(page)).toBe(26)
  })

  for (const { name, number } of [
    { name: "an earlier page", number: 28 },
    { name: "the first page", number: 6 },
  ]) {
    test(`on ${name} only moves the place after reading on`, async ({
      page,
    }) => {
      await startWithPlace(page, 479)
      await open(page, getAddress(number))
      await waitForTwoLooks(page)
      expect(await getRemembered(page)).toBe(479)

      await read(page, number + 2, 300)
    })
  }
})

test.describe("a page that the reader had before", () => {
  test("offers to continue on the same page", async ({ page }) => {
    await open(page, techSupport)
    await read(page, 10, 200)
    const top = await getTop(page, 10)

    // Without a story in the address, like a bookmark
    await open(page, techSupport)
    await scrollToStory(page, 2)
    await waitForTwoLooks(page)
    expect(await getRemembered(page)).toBe(10)

    await getContinueLink(page).click()
    await waitForTwoLooks(page)
    expect(Math.abs((await getTop(page, 10)) - top)).toBeLessThan(30)
    expect(await getRemembered(page)).toBe(10)
    await expect(getContinueLink(page)).toHaveCount(0)
  })

  test("offers to continue on a later page", async ({ page }) => {
    await open(page, getAddress(26))
    await read(page, 29)
    const place = await getPlace(page)

    await open(page, techSupport)
    await scrollToStory(page, 10)
    await waitForTwoLooks(page)
    expect(await getPlace(page)).toEqual(place)

    await getContinueLink(page).click()
    await expect(page).toHaveURL(/\?pageCursor=2#story-29$/)
    await expect.poll(() => getStoryInView(page)).toBe(29)
  })

  test("does not move the place while paging on", async ({ page }) => {
    await startWithPlace(page, 190)
    await open(page, `${techSupport}?pageCursor=3`)
    await expect(getContinueLink(page)).toHaveCount(1)
    await scrollToStory(page, 53)
    await waitForTwoLooks(page)
    expect(await getRemembered(page)).toBe(190)

    await getNextPageLink(page).click()
    await expect(page).toHaveURL(/pageCursor=4$/)
    await scrollToStory(page, 78)
    await waitForTwoLooks(page)
    expect(await getRemembered(page)).toBe(190)
  })

  test("does not move a place on the page after the next one", async ({
    page,
  }) => {
    await open(page, `${techSupport}?pageCursor=3`)
    await read(page, 55, 200)

    await open(page, techSupport)
    await getNextPageLink(page).click()
    await expect(page).toHaveURL(/pageCursor=2$/)
    await waitForTwoLooks(page)
    expect(await getRemembered(page)).toBe(55)
  })
})
