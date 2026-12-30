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

/**
 * Lemmy hides text behind a title with
 *
 *     ::: spoiler Title
 *     Text
 *     :::
 */
const marked = new Marked({
  tokenizer: {
    // It fills up every row, which can take gigabytes when the table is wide
    table: src =>
      src.split("\n", 1)[0].split("|").length > 50 ? undefined : false,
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

const allowedTags = [...sanitizeHtml.defaults.allowedTags, "details", "summary"]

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
function renderBlocks(tokens: Token[], post: Post) {
  const blocks: React.ReactNode[] = []
  let text: Token[] = []
  const endText = () => {
    if (text.length) {
      const html = sanitizeHtml(marked.parser(text), { allowedTags })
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
              <PostImage {...media} alt={token.text} />
            )}
          </div>,
        )
      }
    } else if (token.type === "blockquote" && token.raw.includes("![")) {
      endText()
      blocks.push(
        <blockquote key={blocks.length}>
          {renderBlocks(token.tokens ?? [], post)}
        </blockquote>,
      )
    } else if (token.type === "spoiler" && token.raw.includes("![")) {
      endText()
      blocks.push(
        <details key={blocks.length}>
          <summary>{token.title}</summary>
          {renderBlocks(token.tokens ?? [], post)}
        </details>,
      )
    } else {
      text.push(token)
    }
  }
  endText()
  return blocks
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
    ? find(marked.lexer(limitEmphasis(post.text)))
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
    blocks = renderBlocks(marked.lexer(limitEmphasis(post.text ?? "")), post)
  } catch (e) {
    console.error("Could not parse selftext", e)
  }

  return <div className={styles.text}>{blocks}</div>
}
