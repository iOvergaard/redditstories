"use client"

import React from "react"
import styles from "./Search.module.css"
import { useRouter } from "next/navigation"

export default function Search() {
  const router = useRouter()

  const onSearchSubmit = (event: any) => {
    event.preventDefault()
    const searchValue: string = event.target.search.value
    // Also accept names written as /c/name, r/name or !name@server
    const community = searchValue
      .toLowerCase()
      .trim()
      .replace(/^(\/?[cr]\/|!)/, "")
    const formattedPath = `/c/${encodeURIComponent(community).replace(
      "%40",
      "@",
    )}`
    router.push(formattedPath, { forceOptimisticNavigation: true })
  }

  return (
    <form className={styles.form} onSubmit={onSearchSubmit}>
      <input
        className={styles.search}
        type="search"
        name="search"
        placeholder="Type community..."
        required
      />
      <button>Go</button>
    </form>
  )
}
