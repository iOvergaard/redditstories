import styles from "./Controls.module.css"
import GoToStory from "@/components/GoToStory"
import SaveButton from "@/components/SaveButton"
import ViewLink from "@/components/ViewLink"

type Props = {
  path: string
  /** Of this page, when it is not the first one */
  cursor?: string
  isCollage?: boolean
  numbered?: { total: number; perPage: number }
}

/** What the reader can do with a community, which is the same for all of them */
export default function Controls({ path, cursor, isCollage, numbered }: Props) {
  return (
    <div className={styles.controls}>
      <ViewLink path={path} cursor={cursor} isCollage={isCollage} />
      <SaveButton path={path} />
      {numbered && <GoToStory path={path} {...numbered} />}
    </div>
  )
}
