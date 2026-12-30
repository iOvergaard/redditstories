import { useSyncExternalStore } from "react"

/**
 * Remembers on the phone how the reader last looked at each community, as a list of
 * stories or as a collage of its pictures.
 */
export type View = "list" | "collage"

const prefix = "view:"

/**
 * Says to show the list, also to who last looked at the collage. Only needed where
 * the app cannot tell the browser what the reader chose.
 */
export const asList = "#list"

export function setView(path: string, view: View) {
  try {
    localStorage.setItem(prefix + path, view)
  } catch {
    // It is blocked or full, and the app works without it
  }
}

function getView(path: string): View {
  try {
    return localStorage.getItem(prefix + path) === "collage"
      ? "collage"
      : "list"
  } catch {
    return "list"
  }
}

function subscribe(onChange: () => void) {
  // The back button can show a page as it was when the reader left it
  addEventListener("pageshow", onChange)
  addEventListener("storage", onChange)
  return () => {
    removeEventListener("pageshow", onChange)
    removeEventListener("storage", onChange)
  }
}

/** Is undefined until the scripts have arrived, as the server does not know it */
export function useView(path: string): View | undefined {
  return useSyncExternalStore(
    subscribe,
    () => getView(path),
    () => undefined,
  )
}

/**
 * Runs before the browser shows the list, as every visitor gets the same page. Only
 * for its address without anything else, like a bookmark. A link to a story, a reload
 * and the back button show what they showed before.
 */
export const viewScript = `try{
if(location.hash==="${asList}")history.replaceState(history.state,"",location.pathname)
else if(!location.hash&&!location.search&&performance.getEntriesByType("navigation")[0].type==="navigate"&&localStorage.getItem("${prefix}"+decodeURIComponent(location.pathname))==="collage")location.replace("?view=collage")
}catch{}`
