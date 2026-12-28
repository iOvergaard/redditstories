"use client"

import { useRouter } from "next/navigation"
import { useTransition } from "react"
import styles from "./GoToStory.module.css"
import { forgetPlace } from "@/lib/place"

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
    // The reader wants to continue from here instead
    forgetPlace(path)
    startTransition(() =>
      router.push(
        `${path}${page > 1 ? `?pageCursor=${page}` : ""}#story-${number}`,
      ),
    )
  }

  return (
    <form className={styles.form} action={open}>
      <label>
        Go to story{" "}
        <input type="number" name="number" min={1} max={total} required /> of{" "}
        {total.toLocaleString("en")}
      </label>{" "}
      <button disabled={isLoading}>{isLoading ? "Loading…" : "Go"}</button>
    </form>
  )
}
