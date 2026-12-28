"use client"

import Link from "next/link"
import { useEffect, useState } from "react"
import styles from "./SaveButton.module.css"
import { getSaved, saveCommunity } from "@/lib/saved"

type Props = {
  path: string
}

export default function SaveButton({ path }: Props) {
  const [status, setStatus] = useState("")
  const [isSaving, setIsSaving] = useState(false)
  const [isSaved, setIsSaved] = useState(false)

  useEffect(() => {
    getSaved().then(
      saved => setIsSaved(saved.some(community => community.path === path)),
      () => {},
    )
  }, [path])

  const save = async () => {
    setIsSaving(true)
    try {
      await saveCommunity(path, setStatus)
      setIsSaved(true)
      setStatus("")
    } catch (error) {
      console.error("Could not save", path, error)
      setStatus("Could not be saved.")
    }
    setIsSaving(false)
  }

  return (
    <p className={styles.save} role="status">
      {status}{" "}
      {isSaved && !status && (
        <Link href="/saved" prefetch={false}>
          Saved
        </Link>
      )}{" "}
      {!isSaving && (
        <button onClick={save}>
          {status ? "Try again" : isSaved ? "Update" : "Save for offline"}
        </button>
      )}
    </p>
  )
}
