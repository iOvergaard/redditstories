import "server-only"

import React from "react"
import { marked, type Token, type Tokens } from "marked"
import sanitizeHtml from "sanitize-html"

import PostImage from "@/components/PostImage"
import styles from "./PostText.module.css"
import { getImage, type Post } from "@/lib/lemmy"

type Props = {
  post: Post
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
 * Those are in paragraphs and quotes. The sanitizer removes any others.
 */
function renderBlocks(tokens: Token[], post: Post) {
  const blocks: React.ReactNode[] = []
  let text: Token[] = []
  const endText = () => {
    if (text.length) {
      const html = sanitizeHtml(marked.parser(text))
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
      const image = getImage(token.href)
      if (image && token.href !== post.url) {
        endText()
        blocks.push(
          <div key={blocks.length} className={styles.image}>
            <PostImage {...image} alt={token.text} />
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
    } else {
      text.push(token)
    }
  }
  endText()
  return blocks
}

export default function PostText({ post }: Props) {
  let blocks: React.ReactNode[] = []
  try {
    blocks = renderBlocks(marked.lexer(post.text ?? ""), post)
  } catch (e) {
    console.error("Could not parse selftext", e)
  }

  return <div className={styles.text}>{blocks}</div>
}
