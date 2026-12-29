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
    // Or this would not test anything
    expect((await videos.count()) + (await pictures.count())).toBeGreaterThan(0)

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
