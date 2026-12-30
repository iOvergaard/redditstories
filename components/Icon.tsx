// All on a square of 24 by 24, and drawn with lines
const shapes = {
  collage: "M4 4h9v7H4zM16 4h4v7h-4zM4 14h4v6H4zM11 14h9v6h-9z",
  list: "M4 6h16M4 12h16M4 18h10",
  save: "M12 4v11M7 10l5 5 5-5M5 20h14",
  saved: "M6 10l4.5 4.5L18 6M5 20h14",
  update: "M20 5v5h-5M19.5 10A8 8 0 1 0 20 14",
  go: "M5 12h14M13 6l6 6-6 6",
}

type Props = {
  name: keyof typeof shapes
}

/** Says nothing by itself, so what is around it needs a label */
export default function Icon({ name }: Props) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="20"
      height="20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      style={{ verticalAlign: "middle" }}
      aria-hidden
    >
      <path d={shapes[name]} />
    </svg>
  )
}
