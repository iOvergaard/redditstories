"use client"

import Form from "next/form"
import { useRouter } from "next/navigation"
import { useTransition, type FormEvent } from "react"
import styles from "./Search.module.css"
import { findPath } from "@/lib/search"

type Props = {
  defaultValue?: string
}

export default function Search({ defaultValue }: Props) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()

  // Without going through the search page, which would be empty until the community is there
  const open = (event: FormEvent<HTMLFormElement>) => {
    const query = new FormData(event.currentTarget).get("q")
    const path = findPath(String(query).trim())
    if (path) {
      event.preventDefault()
      startTransition(() => router.push(path))
    }
  }

  return (
    <Form className={styles.form} action="/search" onSubmit={open}>
      <input
        className={styles.search}
        type="search"
        name="q"
        placeholder="Find community..."
        defaultValue={defaultValue}
        required
      />
      <button>{isPending ? "…" : "Go"}</button>
    </Form>
  )
}
