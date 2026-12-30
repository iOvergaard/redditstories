import { devices, type Page } from "@playwright/test"
import {
  bofh,
  expect,
  expectScroll,
  getAddress,
  getNextPageLink,
  getPlace,
  getScroll,
  getStories,
  getTop,
  nosleep,
  open,
  read,
  techSupport,
  test,
  tifu,
  waitForTwoLooks,
} from "./helpers"

// The app removes ?view= from the address
const pictures = "/c/pics?view=collage"
const gifs = "/c/gifs?view=collage"

const getTiles = (page: Page) => page.locator("li a[id^=tile-]")
const getViewer = (page: Page) => page.getByRole("dialog")

const getTileIds = (page: Page) =>
  getTiles(page).evaluateAll(tiles =>
    tiles.map(tile => tile.id.replace("tile-", "")),
  )

/** Waits until this picture fills the screen, and the address names it */
async function expectPicture(page: Page, id: string) {
  await expect(page).toHaveURL(new RegExp(`#photo-${id}$`))
  await expect(page.locator(`#photo-${id}`)).toBeInViewport({ ratio: 0.9 })
}

/** Moves on like a swipe, which the browser does by itself on a phone */
async function swipeTo(page: Page, id: string) {
  await page
    .locator(`#photo-${id}`)
    .evaluate(slide => slide.scrollIntoView({ behavior: "smooth" }))
  await expectPicture(page, id)
}

test("a community with pictures links to its collage and back", async ({
  page,
}) => {
  await open(page, "/c/pics")
  await page.getByRole("link", { name: "Show as a collage" }).click()
  await expect(getTiles(page)).not.toHaveCount(0)
  expect(await getTiles(page).count()).toBeGreaterThan(9)

  await getNextPageLink(page).click()
  await expect(page).toHaveURL(/\?pageCursor=\w+$/)
  const cursor = new URL(page.url()).searchParams.get("pageCursor")
  await page.getByRole("link", { name: "Show as a list" }).click()
  await expect(page).toHaveURL(`/c/pics?pageCursor=${cursor}`)
})

for (const { path, hasNumbers } of [
  { path: "/c/pics", hasNumbers: false },
  { path: tifu, hasNumbers: false },
  { path: nosleep, hasNumbers: false },
  { path: techSupport, hasNumbers: true },
  { path: bofh, hasNumbers: true },
]) {
  test(`the controls of ${path} are the same in both views`, async ({
    page,
  }) => {
    // The narrowest phone, where they still fit next to each other
    await page.setViewportSize({ width: 320, height: 568 })
    const save = page.getByRole("button", { name: "Save for offline" })
    const goToStory = page.getByLabel("Go to story")

    for (const other of ["collage", "list"]) {
      const link = page.getByRole("link", { name: `Show as a ${other}` })
      if (other === "collage") {
        await open(page, path)
      }
      const { y } = (await link.boundingBox())!
      expect((await save.boundingBox())!.y).toBe(y)
      await expect(goToStory).toHaveCount(hasNumbers ? 1 : 0)
      if (hasNumbers) {
        const go = page.getByRole("button", { name: "Go", exact: true })
        expect((await go.boundingBox())!.y).toBe(y)
      }
      await link.click()
      await expect(link).toHaveCount(0)
      await expect(page).toHaveURL(path)
    }
  })
}

test.describe("looking at the pictures of an archive", () => {
  test("does not lose the line", async ({ page }) => {
    await open(page, getAddress(28))
    await read(page, 33, 340)
    const top = await getTop(page, 33)
    const place = await getPlace(page)

    await page.getByRole("link", { name: "Show as a collage" }).click()
    await page.getByRole("link", { name: "Show as a list" }).click()
    await expect(page).toHaveURL(getAddress(33))
    await waitForTwoLooks(page)
    expect(Math.abs((await getTop(page, 33)) - top)).toBeLessThan(30)
    expect(await getPlace(page)).toEqual(place)
  })

  test("is not reading, so the next page does not move the place", async ({
    page,
  }) => {
    await open(page, techSupport)
    await read(page, 10, 200)
    const place = await getPlace(page)

    await page.getByRole("link", { name: "Show as a collage" }).click()
    await expect(getStories(page)).toHaveCount(0)
    await getNextPageLink(page).click()
    await expect(page).toHaveURL(`${techSupport}?pageCursor=2`)
    await page.getByRole("link", { name: "Show as a list" }).click()
    await expect(page).toHaveURL(`${techSupport}?pageCursor=2#top`)
    await waitForTwoLooks(page)
    expect(await getPlace(page)).toEqual(place)
  })
})

test("each row fills the width, with pictures that are equally high", async ({
  page,
}) => {
  await open(page, pictures)
  const boxes = await getTiles(page).evaluateAll(tiles =>
    tiles.map(tile => {
      const { top, height, right } = tile.getBoundingClientRect()
      return { top: Math.round(top), height: Math.round(height), right }
    }),
  )
  const rows = Object.values(Object.groupBy(boxes, ({ top }) => top))
  expect(rows.length).toBeGreaterThan(3)
  // The last one can be too short to fill
  for (const row of rows.slice(0, -1)) {
    expect(Math.abs(row!.at(-1)!.right - 390)).toBeLessThan(2)
    expect(new Set(row!.map(({ height }) => height)).size).toBe(1)
  }
  expect(await page.evaluate(() => document.body.scrollWidth)).toBe(390)
})

test.describe("a picture", () => {
  test("opens after a tap, and going back closes it", async ({ page }) => {
    await open(page, pictures)
    const ids = await getTileIds(page)
    await page.locator(`#tile-${ids[6]}`).scrollIntoViewIfNeeded()
    const scroll = await getScroll(page)
    await page.locator(`#tile-${ids[6]}`).click()
    await expectPicture(page, ids[6])

    await swipeTo(page, ids[7])
    await page.goBack()
    await expect(getViewer(page)).toHaveCount(0)
    await expect(page).toHaveURL("/c/pics")
    await expect(page.locator(`#tile-${ids[7]}`)).toBeInViewport()
    expect(Math.abs((await getScroll(page)) - scroll)).toBeLessThan(664)
  })

  test("is where the collage continues after swiping far", async ({ page }) => {
    await open(page, pictures)
    const ids = await getTileIds(page)
    await page.locator(`#tile-${ids[0]}`).click()
    await expectPicture(page, ids[0])
    const far = ids[19]
    await page
      .locator(`#photo-${far}`)
      .evaluate(slide => slide.scrollIntoView())
    await expectPicture(page, far)

    await page.getByRole("button", { name: "Close" }).click()
    await expect(getViewer(page)).toHaveCount(0)
    await expect(page.locator(`#tile-${far}`)).toBeInViewport({ ratio: 0.9 })
  })

  test("has an address that opens it, also after a reload", async ({
    page,
  }) => {
    await open(page, pictures)
    const [, , , id] = await getTileIds(page)
    // Only the part after # changes, which does not load the page again
    await page.goto("/saved")
    await open(page, `${pictures}#photo-${id}`)
    await expectPicture(page, id)
    await page.reload()
    await expectPicture(page, id)

    // There is no page before it to go back to
    await page.keyboard.press("Escape")
    await expect(getViewer(page)).toHaveCount(0)
    await expect(page).toHaveURL("/c/pics")
  })

  test("leads to its post, and going back shows it again", async ({ page }) => {
    await open(page, pictures)
    const [id] = await getTileIds(page)
    await getTiles(page).first().click()
    await expectPicture(page, id)
    await page.locator(`#photo-${id} figcaption a`).first().click()
    await expect(page).toHaveURL(new RegExp(`/post/${id.split("-")[0]}$`))
    await expect(getViewer(page)).toHaveCount(0)

    await page.goBack()
    await expectPicture(page, id)
    await page.goBack()
    await expect(getViewer(page)).toHaveCount(0)
    await expect(getTiles(page)).not.toHaveCount(0)
  })

  test("is followed by the next page after the last one", async ({ page }) => {
    await open(page, pictures)
    await getTiles(page).first().click()
    // The page behind it has the same link
    const next = getViewer(page).getByRole("link", { name: /^Next page/ })
    await next.evaluate(link => link.scrollIntoView())
    await next.click()
    await expect(page).toHaveURL(/\?pageCursor=\w+$/)
    await expect(getViewer(page)).toHaveCount(0)
    await expectScroll(page, 0)
  })
})

test.describe("before the scripts have arrived", () => {
  test.use({ javaScriptEnabled: false })

  test("a tap opens the post", async ({ page }) => {
    await page.goto(pictures)
    await getTiles(page).first().click()
    await expect(page).toHaveURL(/\/post\/\d+$/)
  })
})

test("a GIF waits for a tap, also after a swipe", async ({ page, baseURL }) => {
  const downloads: string[] = []
  page.on("request", request => {
    const url = request.url()
    // The server makes the others smaller, or makes a still of them
    if (
      ["image", "media"].includes(request.resourceType()) &&
      !url.startsWith("data:") &&
      !url.startsWith(new URL("/_next/image?", baseURL).href)
    ) {
      downloads.push(url)
    }
  })
  await open(page, gifs)
  await page.waitForLoadState("networkidle")
  expect(downloads).toEqual([])

  // Both with a still, next to each other
  const ids = await getTiles(page).evaluateAll(tiles =>
    tiles.map(tile =>
      tile.querySelector("img") && tile.textContent === "GIF"
        ? tile.id.replace("tile-", "")
        : "",
    ),
  )
  const index = ids.findIndex((id, index) => id && ids[index + 1])
  expect(index).toBeGreaterThan(-1)

  await page.locator(`#tile-${ids[index]}`).click()
  await expectPicture(page, ids[index])
  await expect.poll(() => downloads.length).toBe(1)

  await swipeTo(page, ids[index + 1])
  const play = page.locator(`#photo-${ids[index + 1]} button`)
  await expect(play).toHaveText("▶ GIF")
  expect(downloads).toHaveLength(1)
  await play.click()
  await expect.poll(() => downloads.length).toBe(2)
})

test("a wrong page of a collage is Not Found", async ({ request }) => {
  const address = `${pictures}&pageCursor=garbage`
  expect((await request.get(address)).status()).toBe(404)
})

test("the pictures on the screen really load", async ({ page }) => {
  await open(page, pictures)
  const images = getTiles(page).locator("img")
  for (const image of (await images.all()).slice(0, 4)) {
    // It is zero for one that is broken
    await expect(image).not.toHaveJSProperty("naturalWidth", 0)
    await expect(image).toHaveJSProperty("complete", true)
  }
})

test("the keys work on the picture that is open", async ({ page }) => {
  await open(page, pictures)
  const ids = await getTileIds(page)
  await page.locator(`#tile-${ids[2]}`).click()
  await expectPicture(page, ids[2])
  await page.keyboard.press("ArrowRight")
  await expectPicture(page, ids[3])

  await page.keyboard.press("Tab")
  await expect(page.locator(`#photo-${ids[3]} :focus`)).toHaveCount(1)
  await expectPicture(page, ids[3])
})

test("a mouse has buttons for the other pictures", async ({ browser }) => {
  const context = await browser.newContext(devices["Desktop Chrome"])
  const page = await context.newPage()
  await open(page, pictures)
  const ids = await getTileIds(page)
  await page.locator(`#tile-${ids[0]}`).click()
  await expectPicture(page, ids[0])
  const previous = page.getByRole("button", { name: "Previous picture" })
  await expect(previous).toHaveCount(0)

  await page.getByRole("button", { name: "Next picture" }).click()
  await expectPicture(page, ids[1])
  await previous.click()
  await expectPicture(page, ids[0])
  await context.close()
})

test("the open picture is sharper than the copy of Lemmy", async ({ page }) => {
  await open(page, "/c/comicstrips?view=collage")
  const tile = getTiles(page).filter({ has: page.locator("img") })
  const ids = (await getTileIds(page)).slice(0, 12)
  await tile.first().click()
  let sharp = 0
  for (const id of ids) {
    await swipeTo(page, id)
    const image = page.locator(`#photo-${id} img`)
    if (await image.count()) {
      await expect(image).toHaveJSProperty("complete", true)
      // The size of the file, as the image itself has that in the layout
      const size = await image.evaluate(async (image: HTMLImageElement) => {
        const file = await (await fetch(image.currentSrc)).blob()
        const { width, height } = await createImageBitmap(file)
        return Math.max(width, height)
      })
      sharp += size > 512 ? 1 : 0
    }
  }
  expect(sharp).toBeGreaterThan(ids.length / 2)
})

test("pictures for adults wait for a tap in other communities", async ({
  page,
}) => {
  await open(page, "/post/55381196")
  await expect(page.getByText(/^NSFW · /)).toBeVisible()
  await expect(page.getByText("Show image from").first()).toBeVisible()
  await expect(page.locator("article img:visible")).toHaveCount(0)
})
