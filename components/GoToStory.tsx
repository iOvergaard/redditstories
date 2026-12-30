"use client"

import { useRouter } from "next/navigation"
import { useTransition } from "react"
import styles from "./Controls.module.css"
import Icon from "@/components/Icon"
import { withView } from "@/lib/view"

type Props = {
  path: string
  total: number
  perPage: number
}

/** Opens a story by its number, such as to continue on another device */
export default function GoToStory({ path, total, perPage }: Props) {
  const router = useRouter()
  const [isLoading, startTransition] = useTransition()

  const open = (form: FormData) => {
    const number = Number(form.get("number"))
    const page = Math.ceil(number / perPage)
    const href = `${path}${page > 1 ? `?pageCursor=${page}` : ""}#story-${number}`
    startTransition(() => router.push(withView(href, "list")))
  }

  return (
    <form className={styles.form} action={open}>
      <input
        type="number"
        name="number"
        min={1}
        max={total}
        required
        placeholder="Story"
        aria-label="Go to story"
      />
      of {total.toLocaleString("en")}
      <button
        disabled={isLoading}
        className={styles.control}
        aria-label="Go"
        title="Go"
      >
        {isLoading ? "…" : <Icon name="go" />}
      </button>
    </form>
  )
}
