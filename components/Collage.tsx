"use client"

import Image from "next/image"
import {
  useEffect,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type MouseEvent,
} from "react"
import { flushSync } from "react-dom"
import styles from "./Collage.module.css"
import PictureViewer from "@/components/PictureViewer"
import type { Picture } from "@/lib/collage"

type Props = {
  pictures: Picture[]
  /** The next page */
  next?: string
}

const prefix = "#photo-"
const changed = "collage"

function subscribe(onChange: () => void) {
  // Next.js does not tell when only this part of the address changes
  addEventListener(changed, onChange)
  addEventListener("popstate", onChange)
  return () => {
    removeEventListener(changed, onChange)
    removeEventListener("popstate", onChange)
  }
}

/** Makes the small picture grow into the large one, in browsers that can */
function grow(tile: HTMLElement, id: string, open: () => void) {
  if (
    !document.startViewTransition ||
    matchMedia("(prefers-reduced-motion: reduce)").matches
  ) {
    open()
    return
  }
  tile.style.viewTransitionName = "photo"
  document.startViewTransition(() => {
    tile.style.viewTransitionName = ""
    open()
    const media = document.getElementById(`media-${id}`)
    media?.style.setProperty("view-transition-name", "photo")
  })
}

export default function Collage({ pictures, next }: Props) {
  // The address names the open picture, so the back button closes it
  const hash = useSyncExternalStore(
    subscribe,
    () => location.hash,
    () => "",
  )
  const opened = pictures.find(({ id }) => hash === prefix + id)
  const [tapped, setTapped] = useState<string>()

  // The reader may have come a long way since opening the first one
  const id = opened?.id
  useEffect(() => {
    return () => {
      // After the browser has gone back to where the reader opened it
      requestAnimationFrame(() => {
        if (id && !location.hash) {
          document
            .getElementById(`tile-${id}`)
            ?.scrollIntoView({ block: "nearest" })
        }
      })
    }
  }, [id])

  // With the state of Next.js, it leaves this alone
  const setAddress = (id?: string) => {
    const href = id ? prefix + id : location.pathname + location.search
    history.replaceState(history.state, "", href)
    dispatchEvent(new Event(changed))
  }

  const open = (event: MouseEvent<HTMLElement>, id: string) => {
    // Such as in a new tab
    if (event.metaKey || event.ctrlKey || event.shiftKey) {
      return
    }
    event.preventDefault()
    grow(event.currentTarget, id, () =>
      flushSync(() => {
        setTapped(id)
        history.pushState({ ...history.state, isOpened: true }, "")
        setAddress(id)
      }),
    )
  }

  const close = () => {
    setTapped(undefined)
    if (history.state?.isOpened) {
      history.back()
    } else {
      // The address already named the picture when the page opened
      setAddress()
    }
  }

  return (
    <>
      <ul className={styles.collage}>
        {pictures.map((picture, index) => (
          <li
            key={picture.id}
            style={{ "--ratio": picture.ratio } as CSSProperties}
          >
            <a
              id={`tile-${picture.id}`}
              href={picture.href}
              aria-label={picture.title}
              onClick={event => open(event, picture.id)}
            >
              {picture.image ? (
                <Image
                  src={picture.image}
                  alt={picture.alt ?? ""}
                  width={756}
                  height={Math.round(756 / picture.ratio)}
                  // The sharpest phones look the same with two thirds of their pixels
                  sizes={`(max-width: 800px) and (min-resolution: 2.5dppx) ${Math.round(picture.share * 0.67)}vw, (max-width: 800px) ${picture.share}vw, ${Math.round(picture.ratio * 300)}px`}
                  placeholder="blur"
                  blurDataURL={picture.blur}
                  loading={index < 4 ? "eager" : "lazy"}
                />
              ) : (
                <span className={styles.title}>{picture.title}</span>
              )}
              {picture.kind && (
                <span className={styles.kind}>
                  {picture.kind === "GIF" ? "GIF" : "▶"}
                </span>
              )}
            </a>
          </li>
        ))}
      </ul>
      {opened && (
        <PictureViewer
          pictures={pictures}
          id={opened.id}
          isTapped={opened.id === tapped}
          next={next}
          onChange={setAddress}
          onClose={close}
        />
      )}
    </>
  )
}
