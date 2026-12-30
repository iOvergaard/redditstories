import "server-only"

import React from "react"
import { Marked, type Token, type Tokens } from "marked"
import sanitizeHtml from "sanitize-html"

import PostImage from "@/components/PostImage"
import Video from "@/components/Video"
import styles from "./PostText.module.css"
import { getMedia, type Post } from "@/lib/lemmy"

type Props = {
  post: Post
}

const htmlTags = new Set(
  (
    "a abbr b big blockquote br center code dd del details div dl dt em font h1 h2 h3 " +
    "h4 h5 h6 hr i iframe img ins kbd li ol p picture pre s script small source span " +
    "strike strong style sub summary sup table tbody td tfoot th thead tr tt u ul video"
  ).split(" "),
)

/** Writers use words like <sigh> and <user>, which are not HTML */
function isWord(src: string) {
  const name = /^\s*<\/?([a-z][\w-]*)/i.exec(src)?.[1]
  return !!name && !htmlTags.has(name.toLowerCase())
}

/**
 * Lemmy hides text behind a title with
 *
 *     ::: spoiler Title
 *     Text
 *     :::
 */
const marked = new Marked({
  tokenizer: {
    // Without a token, it stays text
    html: src => (isWord(src) ? undefined : false),
    tag: src => (isWord(src) ? undefined : false),
    // It fills up every row to the width of the first, which can take gigabytes
    table: src => {
      const rows = src.split(/\n\s*\n/, 1)[0].split("\n")
      return rows[0].split("|").length * rows.length > 5000 ? undefined : false
    },
  },
  extensions: [
    {
      name: "spoiler",
      level: "block",
      start: src => src.match(/^ {0,3}:{3,} *spoiler /m)?.index,
      tokenizer(src) {
        // It ends at a line with at least as many colons, or with the text
        const match =
          /^ {0,3}(:{3,}) *spoiler +(.+)(?:\n([^]*?))??(?:\n {0,3}\1:* *(?=\n|$)|$)/.exec(
            src,
          )
        if (match) {
          const [raw, , title, text = ""] = match
          const tokens = this.lexer.blockTokens(text + "\n")
          return { type: "spoiler", raw, title, tokens }
        }
      },
      renderer(token) {
        const title = sanitizeHtml(token.title, {
          disallowedTagsMode: "escape",
        })
        return `<details><summary>${title}</summary>${this.parser.parse(token.tokens ?? [])}</details>`
      },
    },
  ],
})

const allowed = {
  allowedTags: [...sanitizeHtml.defaults.allowedTags, "details", "summary"],
  // Not target, as that page could then send this one to another address
  allowedAttributes: { a: ["href"] },
}

// For each one, the server may need a request to another server
const maxImages = 20

/** Leaves out the emphasis in a paragraph with so much that it takes seconds */
function limitEmphasis(text: string) {
  return text
    .split(/(\n[\s>]*\n)/)
    .map(paragraph =>
      (paragraph.match(/[*_~]+/g)?.length ?? 0) > 1000
        ? paragraph.replace(/[*_~]+/g, "")
        : paragraph,
    )
    .join("")
}

/** Puts the images in a paragraph next to it instead, like [text, image, text] */
function splitParagraph(paragraph: Tokens.Paragraph) {
  const blocks: Token[] = []
  let text: Token[] = []
  const endText = () => {
    if (text.some(token => token.raw.trim())) {
      blocks.push({ ...paragraph, tokens: text })
    }
    text = []
  }

  for (const token of paragraph.tokens) {
    if (token.type === "image") {
      endText()
      blocks.push(token)
    } else {
      text.push(token)
    }
  }
  endText()
  return blocks
}

/**
 * Lemmy has no galleries, so people add more images to the text of their post.
 * Those are in paragraphs, quotes and spoilers. The sanitizer removes any others.
 */
function renderBlocks(tokens: Token[], post: Post, count = { images: 0 }) {
  const blocks: React.ReactNode[] = []
  let text: Token[] = []
  const endText = () => {
    if (text.length) {
      const html = sanitizeHtml(marked.parser(text), allowed)
      blocks.push(
        <div key={blocks.length} dangerouslySetInnerHTML={{ __html: html }} />,
      )
    }
    text = []
  }

  for (const token of tokens.flatMap(token =>
    token.type === "paragraph"
      ? splitParagraph(token as Tokens.Paragraph)
      : token,
  )) {
    if (token.type === "image") {
      const media = getMedia(token.href, post)
      if (media && token.href !== post.url) {
        endText()
        blocks.push(
          <div key={blocks.length} className={styles.image}>
            {media.video ? (
              <Video src={media.video} />
            ) : (
              <PostImage
                {...(count.images++ < maxImages
                  ? media
                  : // Waits for a tap
                    { originalImage: media.originalImage ?? media.image })}
                alt={token.text}
              />
            )}
          </div>,
        )
      }
    } else if (token.type === "blockquote" && token.raw.includes("![")) {
      endText()
      blocks.push(
        <blockquote key={blocks.length}>
          {renderBlocks(token.tokens ?? [], post, count)}
        </blockquote>,
      )
    } else if (token.type === "spoiler" && token.raw.includes("![")) {
      endText()
      blocks.push(
        <details key={blocks.length}>
          <summary>{token.title}</summary>
          {renderBlocks(token.tokens ?? [], post, count)}
        </details>,
      )
    } else {
      text.push(token)
    }
  }
  endText()
  return blocks
}

function parse(text = "") {
  try {
    return marked.lexer(limitEmphasis(text))
  } catch (error) {
    // Such as thousands of quotes in each other, which should only affect this post
    console.error("Could not parse text", error)
    return []
  }
}

/** Finds the images that the text shows, except those behind a spoiler */
export function findImages(post: Post) {
  const find = (tokens: Token[]): Token[] =>
    tokens.flatMap(token =>
      token.type === "image"
        ? token
        : ["paragraph", "blockquote"].includes(token.type)
          ? find((token as Tokens.Generic).tokens ?? [])
          : [],
    )
  // Most posts have none
  return post.text?.includes("![")
    ? find(parse(post.text))
        .filter(({ href }: Tokens.Generic) => href !== post.url)
        .flatMap(({ href, text }: Tokens.Generic) => {
          const media = getMedia(href, post)
          return media ? { ...media, alt: text as string } : []
        })
    : []
}

export default function PostText({ post }: Props) {
  let blocks: React.ReactNode[] = []
  try {
    blocks = renderBlocks(parse(post.text), post)
  } catch (e) {
    console.error("Could not parse selftext", e)
  }

  return <div className={styles.text}>{blocks}</div>
}
