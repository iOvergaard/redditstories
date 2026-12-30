"use client"

import Link from "next/link"
import { useEffect, useState } from "react"
import styles from "./Controls.module.css"
import Icon from "@/components/Icon"
import { getSaved, saveCommunity } from "@/lib/saved"

type Props = {
  path: string
}

export default function SaveButton({ path }: Props) {
  const [status, setStatus] = useState("")
  const [isSaving, setIsSaving] = useState(false)
  const [isSaved, setIsSaved] = useState(false)
  const [hasFailed, setHasFailed] = useState(false)

  useEffect(() => {
    getSaved().then(
      saved => setIsSaved(saved.some(community => community.path === path)),
      () => {},
    )
  }, [path])

  const save = async () => {
    setIsSaving(true)
    setHasFailed(false)
    try {
      await saveCommunity(path, setStatus)
      setIsSaved(true)
      setStatus("Saved for offline")
    } catch (error) {
      console.error("Could not save", path, error)
      setHasFailed(true)
      setStatus("Could not be saved")
    }
    setIsSaving(false)
  }

  const label = hasFailed
    ? "Try again"
    : isSaved
      ? "Update"
      : "Save for offline"
  return (
    <>
      {isSaved && (
        <Link
          href="/saved"
          prefetch={false}
          className={styles.control}
          aria-label="Saved"
          title="Saved"
        >
          <Icon name="saved" />
        </Link>
      )}
      <button
        onClick={save}
        disabled={isSaving}
        className={styles.control}
        aria-label={label}
        title={label}
      >
        <Icon name={isSaved || hasFailed ? "update" : "save"} />
      </button>
      <p className={styles.status} role="status">
        {status}
      </p>
    </>
  )
}
