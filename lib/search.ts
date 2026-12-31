const host = process.env.LEMMY_HOST

/** Reads an address, which people often write without its beginning */
export function parseAddress(query: string) {
  return URL.parse(
    /^[\w-]+(\.[\w-]+)+\/\w+\/./.test(query) ? `https://${query}` : query,
  )
}

/**
 * Finds the page in this app for the address of a community, post or comment, or for a
 * name written as /c/name, r/name, !name@server or name@server
 */
export function findPath(query: string) {
  const url = parseAddress(query)
  const isHost = url?.host === host
  // Other servers have other numbers for the same post
  const post = /^\/(post|comment)\/\d+/.exec(url?.pathname ?? "")
  if (post) {
    return isHost ? post[0] : null
  }

  const [, type, name] = /^\/([cr])\/([^/]+)/.exec(url?.pathname ?? "") ?? []
  if (name) {
    // Reddit addresses find the community with the same name
    const isFull = isHost || type === "r" || name.includes("@")
    return `/c/${name}${isFull ? "" : `@${url?.host}`}`.toLowerCase()
  }

  const short = query.toLowerCase().replace(/^(\/?[cr]\/|!)/, "")
  return short !== query.toLowerCase() || short.includes("@")
    ? `/c/${encodeURIComponent(short).replaceAll("%40", "@")}`
    : null
}
