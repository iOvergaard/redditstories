import {
  expect,
  getAddress,
  getPlace,
  getRemembered,
  getShortcut,
  goToNextPage,
  open,
  read,
  startWithPlace,
  techSupport,
  test,
  waitForTwoLooks,
} from "./helpers"

// A tab that is left open still looks where the reader is, and should not undo what is
// read in another one

for (const { name, number, above } of [
  { name: "a later story", number: 12, above: 400 },
  { name: "the same story", number: 9, above: 700 },
  { name: "an earlier story", number: 5, above: 500 },
]) {
  test(`an open tab leaves the place alone when another tab reads ${name}`, async ({
    page,
    context,
  }) => {
    await open(page, techSupport)
    await read(page, 9, 300)

    const other = await context.newPage()
    await open(other, getAddress(9))
    await read(other, number, above)
    // The browser only tells a tab about changes from another one
    const change = await other.evaluate(
      () =>
        new Promise(resolve => {
          addEventListener("storage", event => resolve(event.newValue))
          setTimeout(resolve, 5000, "none")
        }),
    )
    expect(change).toBe("none")
    expect(await getRemembered(other)).toBe(number)

    // It does count again once the reader goes on there
    await read(page, 10, 200)
  })
}

test("an open tab does not undo going on to the next page", async ({
  page,
  context,
}) => {
  await open(page, techSupport)
  await read(page, 24, 300)

  const other = await context.newPage()
  await open(other, getAddress(24))
  await goToNextPage(other, 26)
  await waitForTwoLooks(page)
  expect(await getRemembered(other)).toBe(26)
})

test("an open home page continues where another tab stopped", async ({
  page,
  context,
}) => {
  await startWithPlace(page, 28)
  await open(page, "/")
  const shortcut = getShortcut(page, techSupport)
  await expect(shortcut).toContainText("story 28 of")

  const other = await context.newPage()
  await open(other, getAddress(40))
  await read(other, 41)
  await read(other, 42)
  const place = await getPlace(other)

  await page.bringToFront()
  await shortcut.getByRole("link").first().click()
  await expect(page).toHaveURL(place!.href)
  expect(await getRemembered(page)).toBe(42)
})

test("touching an old tab does not take the place back", async ({
  page,
  context,
}) => {
  await open(page, techSupport)
  await read(page, 3, 200)

  const other = await context.newPage()
  await open(other, getAddress(28))
  await read(other, 29, 200)

  await page.bringToFront()
  await waitForTwoLooks(page)
  await page.evaluate(() => scrollBy(0, 40))
  await waitForTwoLooks(page)
  expect(await getRemembered(page)).toBe(29)
})
