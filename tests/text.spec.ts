import { expect, getAddress, open, originalBofh, retail, test } from "./helpers"

// The text of a story has to stay as the writer left it

test("words like <user> are not taken for HTML", async ({ page }) => {
  await open(page, getAddress(981))
  const story = page.locator("#story-981")
  await expect(story).toContainText("I am, and <potentially sick user> is too.")
  await expect(story).toContainText("can you go check on <user> real quick?")

  await open(page, getAddress(781))
  await expect(page.locator("#story-781")).toContainText("<politician>")
})

test("quotes that the archive damaged are quotes again", async ({ page }) => {
  await open(page, `${retail}#story-7`)
  const story = page.locator("#story-7")
  await expect(story.locator("blockquote").first()).toContainText(
    "I've never used that button before",
  )
  await expect(story).not.toContainText("> >")
})

test("a post names its community", async ({ page }) => {
  await open(page, "/post/56233427")
  await page
    .locator("footer")
    .getByRole("link", { name: /^\/c\// })
    .click()
  await expect(page).toHaveURL(/\/c\//)
  await expect(page.locator("article[id]").first()).toBeVisible()
})

test("code is not stretched to the width of the page", async ({ page }) => {
  await open(page, getAddress(27))
  const code = page.locator("#story-27 code").first()
  await expect(code).toHaveText(/^C:\\> C:\\path/)
  // The space after the prompt, which was as wide as five letters
  const { space, letter } = await code.evaluate(code => {
    const measure = (start: number) => {
      const range = document.createRange()
      range.setStart(code.firstChild!, start)
      range.setEnd(code.firstChild!, start + 1)
      return range.getBoundingClientRect().width
    }
    return { space: measure(4), letter: measure(0) }
  })
  expect(space).toBeCloseTo(letter, 0)

  await open(page, `${originalBofh}#story-7`)
  await expect(page.locator("#story-7 pre")).toHaveCSS("text-align", "left")
  // Everything around it is
  await expect(
    page.locator("#story-7 div", { has: page.locator("pre") }).first(),
  ).toHaveCSS("text-align", "justify")
})
