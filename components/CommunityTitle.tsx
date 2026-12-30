import Link from "next/link"
import styles from "./CommunityTitle.module.css"

type Props = {
  name: string
}

export default function CommunityTitle({ name }: Props) {
  const [community, server] = name.split("@")
  return (
    <Link href="/" prefetch={false}>
      <h1 className={styles.title}>
        {community}
        {server && (
          <>
            {/* A better place for a new line than inside a word */}
            <wbr />@{server}
          </>
        )}
      </h1>
    </Link>
  )
}
