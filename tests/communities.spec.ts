import {
  bofh,
  expect,
  getStories,
  nosleep,
  open,
  retail,
  techSupport,
  test,
  tifu,
} from "./helpers"

test.describe("above every title", () => {
  const date = String.raw`[A-Z]\w+ \d+, 20\d\d`

  for (const { address, format, count } of [
    {
      address: `${techSupport}?pageCursor=41`,
      format: /^Story 1,0\d\d · [A-Z]\w+ \d+, 2026$/,
      count: 15,
    },
    {
      address: retail,
      format: new RegExp(String.raw`^Story \d+ · ${date}$`),
      count: 25,
    },
    {
      address: `${bofh}?pageCursor=2`,
      format: /^Story (1[1-9]|20) · 1995, episode 1\d$|^Story \d\d · 1996/,
      count: 10,
    },
  ]) {
    test(`is the number of the story in ${address}`, async ({ page }) => {
      await open(page, address)
      const lines = getStories(page).locator("header > p")
      await expect(lines).toHaveText(Array(count).fill(format))
      await expect(getStories(page)).toHaveCount(count)
    })
  }

  for (const address of [nosleep, "/c/pics", "/post/56233427"]) {
    test(`is only the date in ${address}`, async ({ page }) => {
      await open(page, address)
      const count = await getStories(page).count()
      // Pinned posts are left out
      expect(count).toBeGreaterThanOrEqual(address.startsWith("/post") ? 1 : 20)
      const lines = getStories(page).locator("header > p")
      await expect(lines).toHaveText(Array(count).fill(new RegExp(`^${date}$`)))
    })
  }

  test.describe("on a Danish phone far away", () => {
    // Half of the time, it is already tomorrow there
    const timeZone = "Pacific/Kiritimati"
    test.use({ locale: "da-DK", timezoneId: timeZone })

    test("the date is that of the reader", async ({ page }) => {
      await open(page, tifu)
      const dates = await getStories(page)
        .locator("time")
        .evaluateAll((times: HTMLTimeElement[]) =>
          times.map(time => [time.dateTime, time.textContent]),
        )
      expect(dates.length).toBeGreaterThan(0)
      for (const [dateTime, text] of dates) {
        expect(text).toBe(
          new Date(dateTime!).toLocaleString("da-DK", {
            year: "numeric",
            month: "short",
            day: "numeric",
            timeZone,
          }),
        )
      }
      // Not that of the server
      expect(
        dates.some(([dateTime]) => Number(dateTime!.slice(11, 13)) >= 10),
      ).toBe(true)
    })
  })
})

test.describe("below the last story", () => {
  for (const { address, footer } of [
    { address: techSupport, footer: "Next page →" },
    { address: retail, footer: "Next page →" },
    { address: `${techSupport}?pageCursor=41`, footer: "The end" },
    { address: `${bofh}?pageCursor=17`, footer: "Continues on The Register" },
    // Only this one gets new stories
    { address: tifu, footer: "Refresh 🔃 | Next page →" },
  ]) {
    test(`is “${footer}” in ${address}`, async ({ page }) => {
      await open(page, address)
      await expect(page.locator("main > article > footer")).toHaveText(footer)
    })
  }
})
