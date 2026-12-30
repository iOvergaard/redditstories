import { expect, getAddress, open, retail, test } from "./helpers"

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
