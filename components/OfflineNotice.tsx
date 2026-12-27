"use client"

import { useOffline } from "next/offline"
import styles from "./OfflineNotice.module.css"

export default function OfflineNotice() {
  const isOffline = useOffline()
  return (
    <div role="status">
      {isOffline && (
        <p className={styles.notice}>
          You are offline. Links open when the connection is back.
        </p>
      )}
    </div>
  )
}
