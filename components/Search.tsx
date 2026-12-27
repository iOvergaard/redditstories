import Form from "next/form"
import styles from "./Search.module.css"

type Props = {
  defaultValue?: string
}

export default function Search({ defaultValue }: Props) {
  return (
    <Form className={styles.form} action="/search">
      <input
        className={styles.search}
        type="search"
        name="q"
        placeholder="Find community..."
        defaultValue={defaultValue}
        required
      />
      <button>Go</button>
    </Form>
  )
}
