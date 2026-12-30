"use client"

import Link from "next/link"
import { useEffect, useState } from "react"
import styles from "./Controls.module.css"
import Icon from "@/components/Icon"
import {
  clearStatus,
  getSaved,
  saveCommunity,
  useSaveStatus,
} from "@/lib/saved"

type Props = {
  path: string
}

export default function SaveButton({ path }: Props) {
  const { text, isSaving = false, hasFailed } = useSaveStatus(path)
  const [isSaved, setIsSaved] = useState(false)

  // Also when it was started on another page
  useEffect(() => {
    getSaved().then(
      saved => setIsSaved(saved.some(community => community.path === path)),
      () => {},
    )
  }, [path, isSaving])

  useEffect(() => () => clearStatus(path), [path])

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
        onClick={() => saveCommunity(path)}
        disabled={isSaving}
        className={styles.control}
        aria-label={label}
        title={label}
      >
        <Icon name={isSaved || hasFailed ? "update" : "save"} />
      </button>
      <p className={styles.status} role="status">
        {text}
      </p>
    </>
  )
}
