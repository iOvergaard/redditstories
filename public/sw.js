// Makes saved communities work without a connection. The app only registers this
// script when something is saved, see lib/saved.ts for what that stores.

// A plane can have WiFi without internet, where requests hang instead of failing
const patience = 5000
let gaveUpAt = 0

// The server stops after thirty seconds, so nothing comes after that
const maxPatience = 35_000
let failedAt = 0

self.addEventListener("install", () => self.skipWaiting())
self.addEventListener("activate", event =>
  event.waitUntil(self.clients.claim()),
)

function findSaved(url) {
  const key = new URL(url)
  // Next.js adds this when it navigates without loading a new page
  key.searchParams.delete("_rsc")
  // The collage is not saved, but the stories on the same page are
  key.searchParams.delete("view")
  if (key.pathname === "/_next/image") {
    // Only one size of each image is saved
    key.searchParams.delete("w")
    key.searchParams.delete("q")
  }
  return caches.match(key, { ignoreVary: true })
}

/** Without this, a page stops in the middle of a word when the connection is lost */
function reloadWhenCut(response) {
  const reader = response.body.getReader()
  const body = new ReadableStream({
    async pull(controller) {
      try {
        const { done, value } = await reader.read()
        return done ? controller.close() : controller.enqueue(value)
      } catch {
        // Wherever it stopped, this ends the tag, title, styles or script first
        const end = `"'></title></style></script><script>location.reload()</script>`
        controller.enqueue(new TextEncoder().encode(end))
        controller.close()
      }
    },
    cancel: reason => reader.cancel(reason),
  })
  return new Response(body, response)
}

async function answer(request) {
  const url = new URL(request.url)
  const saved = await findSaved(url)

  // The name of scripts, styles and images changes with their content. Next.js
  // asks for a page again after it gets HTML, which should not take as long.
  const isWaiting = Date.now() - gaveUpAt > patience
  if (saved && (url.pathname.startsWith("/_next/") || !isWaiting)) {
    return saved
  }

  const isPage = request.mode === "navigate" || request.headers.has("RSC")
  if (!saved && !isPage) {
    return fetch(request)
  }

  try {
    // After a failure, Next.js asks again in the normal way
    const hasFailed =
      request.mode === "navigate" && Date.now() - failedAt < 1000
    const timeout = new Promise((_, reject) =>
      setTimeout(
        reject,
        saved ? patience : hasFailed ? 0 : maxPatience,
        new Error("The connection is too slow"),
      ),
    )
    const response = await Promise.race([fetch(request), timeout])
    if (!saved || !response.body) {
      return response
    }
    if (response.status >= 500) {
      throw new Error("The server fails")
    }
    return request.mode === "navigate" ? reloadWhenCut(response) : response
  } catch (error) {
    // Next.js loads the page in the normal way when it gets HTML here
    if (saved) {
      gaveUpAt = Date.now()
      return request.method === "HEAD" ? new Response() : saved
    }

    failedAt = Date.now()
    // It keeps the address, so that the page can still open later, see SavedList
    const list = await caches.match("/saved", { ignoreVary: true })
    if (!list) {
      throw error
    }
    return request.mode === "navigate"
      ? list
      : new Response("", { headers: { "Content-Type": "text/html" } })
  }
}

self.addEventListener("fetch", event => {
  const { request } = event
  const isOwn = new URL(request.url).origin === self.location.origin
  // Saving has to get the current version, and videos are not saved
  const isSaving = request.mode !== "navigate" && request.cache === "no-store"
  if (
    isOwn &&
    !isSaving &&
    ["GET", "HEAD"].includes(request.method) &&
    !request.headers.has("Range")
  ) {
    event.respondWith(answer(request))
  }
})
