import {
  expect,
  bofh,
  open,
  originalBofh,
  slowDown,
  techSupport,
  test,
} from "./helpers"

// Replacing the domain of a Lemmy address with that of the app shows the same thing

const post = "/post/56233427"

test.describe("addresses of Lemmy", () => {
  test("show the post", async ({ request }) => {
    const response = await request.get(post, { maxRedirects: 0 })
    expect(response.status()).toBe(200)
  })

  for (const { address, goesTo } of [
    { address: `${post}/12345`, goesTo: post },
    { address: "/comment/12345678", goesTo: "/post/19712338" },
  ]) {
    test(`${address} opens the post of the comment`, async ({
      request,
      baseURL,
    }) => {
      const response = await request.get(address, { maxRedirects: 0 })
      expect(response.status()).toBe(307)
      const location = new URL(response.headers().location, baseURL)
      expect(location.href).toBe(new URL(goesTo, baseURL).href)
    })
  }
})

test.describe("an address that does not exist", () => {
  for (const address of [
    "/comment/99999999",
    "/c/pics?pageCursor=garbage",
    "/post/99999999999999999999",
    "/post/abc",
    "/c/%25",
    `${techSupport}?pageCursor=99999999999999999999`,
    `${techSupport}?pageCursor=0`,
    "/c/pics?pageCursor=not-a-cursor",
    // Every such address would keep a page of its own
    "/c/pics/P1/anything",
    `${bofh}?pageCursor=18`,
    `${originalBofh}?pageCursor=4`,
    `${originalBofh}?pageCursor=0`,
    "/c/bofh-other@bofharchive.com",
  ]) {
    test(`is Not Found, like ${address}`, async ({ request }) => {
      const response = await request.get(address, { maxRedirects: 0 })
      expect(response.status()).toBe(404)
    })
  }

  test.describe("in the browser", () => {
    test.use({ expectedErrors: /status of 404/ })

    test("has a way back", async ({ page }) => {
      await page.goto("/c/nothing-here-xyz")
      await page.getByRole("link", { name: "← RedditStories" }).click()
      await expect(page).toHaveURL("/")
    })
  })
})

test.describe("searching", () => {
  for (const { query, goesTo } of [
    { query: "https://lemmy.world/c/pics", goesTo: "/c/pics" },
    { query: "https://lemmy.ca/c/nostalgia", goesTo: "/c/nostalgia@lemmy.ca" },
    { query: "https://www.reddit.com/r/tifu/comments/1/x", goesTo: "/c/tifu" },
    { query: `https://lemmy.world${post}`, goesTo: post },
    { query: "!pics@lemmy.world", goesTo: "/c/pics@lemmy.world" },
  ]) {
    test(`for ${query} opens it`, async ({ page }) => {
      await page.goto(`/search?q=${encodeURIComponent(query)}`)
      await expect(page).toHaveURL(goesTo)
    })
  }

  test("for an address without its beginning opens it", async ({ page }) => {
    await open(page, "/")
    await page.getByPlaceholder("Find community").fill("lemmy.world/c/pics")
    await page.getByRole("button", { name: "Go" }).click()
    await expect(page).toHaveURL("/c/pics")
  })

  test("shows that a community is loading", async ({ page }) => {
    await open(page, "/")
    await slowDown(page)
    await page.getByPlaceholder("Find community").fill("!tifu@lemmit.online")
    const go = page.locator("form button")
    await go.click()
    await expect(go).toHaveText("…")
    await expect(page).toHaveURL("/c/tifu@lemmit.online")
    await expect(page.locator("article[id]").first()).toBeVisible()
  })

  test("for a post on another server says why it does not open", async ({
    page,
  }) => {
    await page.goto(
      `/search?q=${encodeURIComponent("https://lemmy.ca/post/1")}`,
    )
    await expect(page.getByText(/^Only posts on lemmy\.world/)).toBeVisible()
  })

  test("finds an archive that moved to another server", async ({ page }) => {
    await open(page, "/")
    await page.getByPlaceholder("Find community").fill("tech support")
    await page.getByRole("button", { name: "Go" }).click()
    await expect(page).toHaveURL("/search?q=tech+support")
    await expect(
      page
        .getByRole("listitem")
        .filter({ hasText: "talesfromtechsupport@lemmit.online" }),
    ).toBeVisible()
  })
})
