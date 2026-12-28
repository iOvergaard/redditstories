type Props = {
  src: string
}

export default function Video({ src }: Props) {
  return (
    <video
      src={src}
      controls
      loop
      muted
      playsInline
      // Even "metadata" can download megabytes for each video on the page
      preload="none"
      style={{
        width: "100%",
        height: "auto",
        maxHeight: "100vh",
      }}
    ></video>
  )
}
