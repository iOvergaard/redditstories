"use client"

type Props = {
  html: string
}

/**
 * A script that runs while the browser reads the HTML from the server. React
 * warns about scripts that it renders in the browser, so give it another type.
 */
export default function InlineScript({ html }: Props) {
  return (
    <script
      type={typeof window === "undefined" ? "text/javascript" : "text/plain"}
      suppressHydrationWarning
      dangerouslySetInnerHTML={{ __html: html }}
    />
  )
}
