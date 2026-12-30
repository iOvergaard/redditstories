"use client"

import { useEffect, useState } from "react"
import styles from "./SavedList.module.css"
import Icon from "@/components/Icon"
import { getSaved, removeSaved, type SavedCommunity } from "@/lib/saved"
import { asList } from "@/lib/view"

export default function SavedList() {
  const [saved, setSaved] = useState<SavedCommunity[]>()

  useEffect(() => {
    getSaved().then(setSaved, () => setSaved([]))
  }, [])

  const remove = async (path: string) => {
    await removeSaved(path)
    setSaved(await getSaved())
  }

  if (!saved) {
    return null
  }

  return (
    <>
      {/* The service worker adds this when it can not show a page */}
      {location.search === "?missing" && (
        <p>That page is not saved, and there is no connection.</p>
      )}
      {!saved.length && (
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
            {/* Loads the page in the normal way, which always works offline. The
                collage is not saved. */}
            <a href={!start || start === path ? path + asList : start}>
              {path.replace("/c/", "")}
            </a>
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
