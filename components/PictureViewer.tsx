"use client"

import Image, { getImageProps } from "next/image"
import Link from "next/link"
import {
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type Dispatch,
} from "react"
import styles from "./PictureViewer.module.css"
import type { Picture } from "@/lib/collage"

type Props = {
  pictures: Picture[]
  /** The picture to start with */
  id: string
  /** Whether the reader tapped on it, which also starts a video or a GIF */
  isTapped: boolean
  /** The next page of the collage */
  next?: string
  onChange: Dispatch<string>
  onClose: () => void
}

type MediaProps = {
  picture: Picture
  isPlaying: boolean
  onPlay: () => void
}

function Media({ picture, isPlaying, onPlay }: MediaProps) {
  const { image, file, kind, videoPage, ratio } = picture
  const alt = picture.alt || picture.title
  const size = { width: 756, height: Math.round(756 / ratio) }

  if (kind === "video" && file) {
    return (
      <video
        src={file}
        poster={image && getImageProps({ src: image, alt, ...size }).props.src}
        controls
        loop
        muted
        playsInline
        // Even "metadata" can download megabytes for each video
        preload="none"
        autoPlay={isPlaying}
      />
    )
  }

  return (
    <>
      {file && isPlaying ? (
        // eslint-disable-next-line @next/next/no-img-element -- Next.js does not resize GIFs and images from unknown servers
        <img src={file} alt={alt} />
      ) : (
        image && (
          <Image
            src={image}
            alt={alt}
            {...size}
            sizes="(max-width: 800px) and (min-resolution: 2.5dppx) 67vw, 100vw"
          />
        )
      )}
      {file && !isPlaying && (
        <button className={styles.play} onClick={onPlay}>
          {kind === "GIF"
            ? "▶ GIF"
            : `Show image from ${new URL(file, location.href).host}`}
        </button>
      )}
      {videoPage && (
        <a
          className={styles.play}
          target="_blank"
          rel="noopener noreferrer"
          href={videoPage}
        >
          Watch on {new URL(videoPage).host.replace("www.", "")}
        </a>
      )}
    </>
  )
}

/** Shows one picture at a time. The reader swipes to the others. */
export default function PictureViewer({
  pictures,
  id,
  isTapped,
  next,
  onChange,
  onClose,
}: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const slidesRef = useRef<HTMLDivElement>(null)
  const [playing, setPlaying] = useState(isTapped ? id : undefined)

  const start = useEffectEvent(() => {
    // Shows what the collage has already downloaded until the large one arrives
    for (const picture of pictures) {
      const tile = document.querySelector<HTMLImageElement>(
        `#tile-${picture.id} img`,
      )
      const media = document.getElementById(`media-${picture.id}`)
      if (media && tile?.complete && tile.currentSrc) {
        media.style.backgroundImage = `url("${tile.currentSrc}")`
      }
    }
    document.getElementById(`photo-${id}`)?.scrollIntoView()
  })

  const show = useEffectEvent((slide: HTMLElement) => {
    const shown = slide.dataset.id
    // So that it is there after the next swipe
    slide.nextElementSibling
      ?.querySelector("img")
      ?.setAttribute("loading", "eager")
    if (shown && shown !== id) {
      slidesRef.current
        ?.querySelectorAll("video")
        .forEach(video => video.pause())
      setPlaying(undefined)
      onChange(shown)
    }
  })

  useLayoutEffect(() => {
    const slides = slidesRef.current!
    dialogRef.current!.showModal()
    start()
    const observer = new IntersectionObserver(
      entries => {
        const entry = entries.findLast(({ isIntersecting }) => isIntersecting)
        if (entry) {
          show(entry.target as HTMLElement)
        }
      },
      { root: slides, threshold: 0.6 },
    )
    for (const slide of slides.children) {
      observer.observe(slide)
    }
    return () => observer.disconnect()
  }, [])

  return (
    <dialog
      ref={dialogRef}
      className={styles.viewer}
      aria-label="Pictures"
      onCancel={event => {
        event.preventDefault()
        onClose()
      }}
      onKeyDown={({ key }) => {
        const direction = { ArrowLeft: -1, ArrowRight: 1 }[key]
        if (direction) {
          slidesRef.current!.scrollBy({ left: direction * innerWidth })
        }
      }}
    >
      <button className={styles.close} aria-label="Close" onClick={onClose}>
        ✕
      </button>
      <div ref={slidesRef} className={styles.slides}>
        {pictures.map(picture => (
          <figure
            key={picture.id}
            id={`photo-${picture.id}`}
            data-id={picture.id}
            className={styles.slide}
            style={{ "--ratio": picture.ratio } as CSSProperties}
            // Next to the picture
            onClick={event => event.target === event.currentTarget && onClose()}
          >
            <div id={`media-${picture.id}`} className={styles.media}>
              <Media
                picture={picture}
                isPlaying={playing === picture.id}
                onPlay={() => setPlaying(picture.id)}
              />
            </div>
            <figcaption>
              {picture.href.startsWith("/") ? (
                <Link href={picture.href} prefetch={false}>
                  {picture.title}
                </Link>
              ) : (
                <a
                  target="_blank"
                  rel="noopener noreferrer"
                  href={picture.href}
                >
                  {picture.title}
                </a>
              )}
              {picture.source && picture.image && !picture.kind && (
                <>
                  {" "}
                  <a
                    target="_blank"
                    rel="noopener noreferrer"
                    href={picture.source}
                  >
                    ({new URL(picture.source).host})
                  </a>
                </>
              )}
            </figcaption>
          </figure>
        ))}
        {next && (
          <p className={styles.slide}>
            <Link href={next} prefetch={false}>
              Next page →
            </Link>
          </p>
        )}
      </div>
    </dialog>
  )
}
