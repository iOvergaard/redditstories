import { expect, getStories, open, test } from "./helpers"

test("a post says what its picture shows", async ({ page }) => {
  await open(page, "/post/56267935")
  const post = getStories(page)
  await expect(post.locator("img").first()).toHaveAttribute(
    "alt",
    /^Miners Falls/,
  )
  // Its title is that of the page. Playwright only looks at the name of the element
  // when it searches for a level.
  await expect(post.locator("h2")).toHaveAttribute("aria-level", "1")
})

// Those can be many megabytes, and anyone can post an address where they come from
for (const path of ["/c/gifs", "/c/comicstrips"]) {
  test(`GIFs, videos and pictures of others wait for a tap in ${path}`, async ({
    page,
    baseURL,
  }) => {
    const downloads: string[] = []
    page.on("request", request => {
      if (["image", "media"].includes(request.resourceType())) {
        downloads.push(request.url())
      }
    })
    await open(page, path)
    await page.waitForLoadState("networkidle")

    const videos = page.locator("article video")
    const pictures = page.locator("article details img")
    // Or this would not test anything. Comic strips have none of these on some days, but
    // always have pictures that the server makes smaller.
    if (path === "/c/gifs") {
      expect(await videos.count()).toBeGreaterThan(0)
      expect(await pictures.count()).toBeGreaterThan(0)
    } else {
      expect(downloads.length).toBeGreaterThan(0)
    }

    // The server makes these smaller
    const resized = new URL("/_next/image?", baseURL).href
    const isSmall = (url: string) =>
      /^data:/.test(url) || url.startsWith(resized)
    expect(downloads.filter(url => !isSmall(url))).toEqual([])

    for (const video of await videos.all()) {
      await expect(video).toHaveAttribute("preload", "none")
    }
    for (const picture of await pictures.all()) {
      await expect(picture).toHaveAttribute("alt", /./)
      // It would show as a broken picture
      await expect(picture).not.toHaveAttribute("src", /\.(mp4|webm)$/i)
    }
  })
}

test.describe("a picture that Lemmy has no copy of", () => {
  // It is in the text of this post, and on a small server
  const post = "/post/56413592"

  test("is shown by a small copy", async ({ page }) => {
    await open(page, post)
    const picture = getStories(page).locator("img")
    await expect(picture).toHaveAttribute(
      "src",
      /^\/_next\/image\?url=%2Fcopy%2F/,
    )
    await expect
      .poll(() => picture.evaluate((img: HTMLImageElement) => img.naturalWidth))
      .toBeGreaterThan(100)
  })

  test("is only copied when it is in the post", async ({ page, request }) => {
    await page.goto(post)
    const src = await getStories(page).locator("img").getAttribute("src")
    const copy = new URL(src!, "http://localhost").searchParams.get("url")!
    const response = await request.get(copy)
    expect(response.status()).toBe(200)
    expect(response.headers()["content-type"]).toBe("image/webp")
    expect((await response.body()).length).toBeLessThan(500_000)

    const key = copy.split("/").pop()
    for (const address of [
      `/copy/56233427/${key}`,
      "/copy/56413592/0123456789abcdef",
      "/copy/abc/0123456789abcdef",
      `/copy/56413592/${encodeURIComponent("https://lemmy.world/")}`,
    ]) {
      expect((await request.get(address)).status()).toBe(404)
    }
  })
})

// The server cannot make a still of a video, but most sites have one
for (const path of ["/c/gifs", "/c/videos", "/c/pics"]) {
  test(`almost all of the collage of ${path} has a picture`, async ({
    page,
  }) => {
    await open(page, `${path}?view=collage`)
    const tiles = page.locator("li a[id^=tile-]")
    const count = await tiles.count()
    expect(count).toBeGreaterThan(9)
    const withPicture = await tiles.filter({ has: page.locator("img") }).count()
    expect(withPicture / count).toBeGreaterThan(0.8)
  })
}
