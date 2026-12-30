import "./global.css"
import React from "react"
import styles from "./Layout.module.css"
import EscapeKey from "@/components/EscapeKey"
import OfflineNotice from "@/components/OfflineNotice"
import type { Metadata, Viewport } from "next"

export const metadata: Metadata = {
  title: {
    template: "%s | RedditStories",
    default: "RedditStories",
  },
  description: "Load textual communities very fast even on slow connections!",
  manifest: "/manifest.json",
  appleWebApp: {
    statusBarStyle: "default",
    title: "RedditStories",
    startupImage: "/images/icons/icon-512x512.png",
  },
}

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#fff" },
    { media: "(prefers-color-scheme: dark)", color: "#292929" },
  ],
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en">
      <body>
        <div className={styles.container}>
          <main className={styles.main}>{children}</main>
        </div>
        <OfflineNotice />
        <EscapeKey />
      </body>
    </html>
  )
}
