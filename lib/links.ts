type Shortcut = {
  name: string
  /** Shown instead of the address */
  title?: string
}

const links: Shortcut[] = [
  { name: "talesfromtechsupport@lemmit.online", title: "Tech support tales" },
  { name: "talesfromretail@lemmit.online", title: "Retail tales" },
  { name: "bofh@bofharchive.com", title: "BOFH" },
  { name: "talesfromtechsupport" },
  { name: "tifu" },
  { name: "bestofinternetupdates" },
  { name: "shortstories@literature.cafe" },
  { name: "offmychest" },
  { name: "maliciouscompliance" },
  { name: "letsnotmeet@sopuli.xyz" },
  { name: "keepwriting" },
  { name: "nostalgia@lemmy.ca" },
  { name: "gonewildstories" },
  { name: "erotic_stories@lemmynsfw.com" },
  { name: "eroticliterature@fedinsfw.app" },
  { name: "nosleep@lemmit.online" },
  { name: "tifu@lemmit.online" },
  { name: "bestofredditorupdates@lemmit.online" },
  { name: "gonewildstories@lemmit.online" },
]

export default links
