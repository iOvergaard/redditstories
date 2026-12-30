"use client"

import { useEffect, useState } from "react"
import styles from "./SavedList.module.css"
import Icon from "@/components/Icon"
import {
  getSaved,
  removeSaved,
  useSaving,
  type SavedCommunity,
} from "@/lib/saved"

/** The service worker shows this list instead of a page that it can not get */
function MissingPage() {
  useEffect(() => {
    const timer = setInterval(async () => {
      try {
        // The service worker leaves this alone
        await fetch(location.href, {
          method: "HEAD",
          cache: "no-store",
          credentials: "omit",
        })
        location.reload()
      } catch {
        // Not yet
      }
    }, 3000)
    return () => clearInterval(timer)
  }, [])

  return (
    <p role="status">
      That page is not saved, and there is no connection. It opens when the
      connection is back.
    </p>
  )
}

export default function SavedList() {
  const [saved, setSaved] = useState<SavedCommunity[]>()

  const saving = useSaving()

  useEffect(() => {
    getSaved().then(setSaved, () => setSaved([]))
  }, [saving])

  const remove = async (path: string) => {
    if (
      !navigator.onLine &&
      !confirm("You are offline, so you can not save it again. Remove it?")
    ) {
      return
    }
    await removeSaved(path)
    setSaved(await getSaved())
  }

  if (!saved) {
    return null
  }

  return (
    <>
      {location.pathname !== "/saved" && <MissingPage />}
      {saving && <p>{saving}</p>}
      {!saved.length && !saving && (
        <p>
          Nothing is saved yet. Open a community and tap on <Icon name="save" />{" "}
          below its name.
        </p>
      )}
      {/* Only Safari on iPhones has this, and it is false in a browser tab */}
      {"standalone" in navigator && !navigator.standalone && (
        <p>
          Add this app to the Home Screen and save stories from there. Safari
          keeps them apart from the app, and can remove them when you have not
          visited for a week.
        </p>
      )}
      <ul className={styles.list}>
        {saved.map(({ path, start, stories, bytes, savedAt }) => (
          <li key={path}>
            {/* Loads the page in the normal way, which always works offline */}
            <a href={start ?? path}>{path.replace("/c/", "")}</a>
            <small>
              {stories} stories, saved {new Date(savedAt).toLocaleDateString()},{" "}
              {(bytes / 1e6).toFixed(1)} MB{" "}
              <button onClick={() => remove(path)}>Remove</button>
            </small>
          </li>
        ))}
      </ul>
    </>
  )
}
