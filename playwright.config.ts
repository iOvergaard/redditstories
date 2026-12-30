import { defineConfig, devices } from "@playwright/test"

const port = 3400
/** Tests this address, instead of building the app and starting it here */
const address = process.env.BASE_URL

export default defineConfig({
  testDir: "tests",
  fullyParallel: true,
  // The stories come from small servers, so do not ask for more at once
  workers: 4,
  // Trying again would hide mistakes in the timing, which many tests are about
  retries: 0,
  reporter: "list",
  timeout: 60_000,
  expect: { timeout: 15_000, toPass: { timeout: 15_000 } },
  use: {
    ...devices["iPhone 13"],
    browserName: "chromium",
    baseURL: address ?? `http://localhost:${port}`,
    trace: "off",
  },
  webServer: address
    ? undefined
    : {
        // Caching, prefetching and saving are different in "yarn dev"
        command: `yarn build && yarn start -p ${port}`,
        url: `http://localhost:${port}`,
        timeout: 180_000,
      },
})
