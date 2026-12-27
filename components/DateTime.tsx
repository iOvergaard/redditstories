"use client"

import { useId } from "react"
import InlineScript from "@/components/InlineScript"

interface Props {
  date: number
}

const options: Intl.DateTimeFormatOptions = {
  year: "numeric",
  month: "short",
  day: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
}

/**
 * The server does not know the visitor's language and time zone, so a script
 * corrects its text before the browser shows it. React then keeps that text.
 */
export default function DateTime({ date }: Props) {
  const id = useId()
  const dateObj = new Date(date)
  return (
    <>
      <time
        id={id}
        dateTime={dateObj.toISOString()}
        style={{ display: "inline-block" }}
        suppressHydrationWarning
      >
        {dateObj.toLocaleString(undefined, options)}
      </time>
      <InlineScript
        html={`document.getElementById("${id}").textContent=new Date(${date}).toLocaleString(undefined,${JSON.stringify(
          options,
        )})`}
      />
    </>
  )
}
