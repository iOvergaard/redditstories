import "server-only"

import { createHash } from "node:crypto"
import { lookup } from "node:dns/promises"
import { BlockList } from "node:net"
import sharp from "sharp"
import { keep } from "@/lib/keep"

const maxBytes = 20_000_000

// Next.js makes it smaller for each phone
const maxWidth = 1080

// Next.js does not keep anything of more than 2 MB, and Base64 is a third longer
const maxKeptBytes = 1_400_000

// Private networks and the server itself, where nobody should be able to send it
const privateAddresses = new BlockList()
for (const [address, bits] of [
  ["0.0.0.0", 8],
  ["10.0.0.0", 8],
  ["100.64.0.0", 10],
  ["127.0.0.0", 8],
  ["169.254.0.0", 16],
  ["172.16.0.0", 12],
  ["192.0.0.0", 24],
  ["192.168.0.0", 16],
  ["198.18.0.0", 15],
  ["224.0.0.0", 3],
] as const) {
  privateAddresses.addSubnet(address, bits)
}

async function isPublic({ protocol, port, hostname }: URL) {
  if (protocol !== "https:" || port) {
    return false
  }
  // Those of IPv6 have too many forms to check, and pictures rarely need it
  const addresses = await lookup(hostname, { all: true, family: 4 })
  return addresses.every(({ address }) => !privateAddresses.check(address))
}

/**
 * A GIF starts with its size and its first image, and the others can be many megabytes.
 * Each pixel takes at most 1.5 bytes, and the rest is for colors and comments.
 */
function getUsefulBytes(start: Buffer) {
  return start.toString("latin1", 0, 4) === "GIF8"
    ? start.readUInt16LE(6) * start.readUInt16LE(8) * 1.51 + 100_000
    : Infinity
}

/** Reads a file, or only the start of a GIF, and stops when it is too large */
async function read(response: Response) {
  const parts: Uint8Array[] = []
  let size = 0
  for await (const part of response.body ?? []) {
    size += part.length
    if (size > maxBytes) {
      throw new Error("The image is too large")
    }
    parts.push(part)
    if (size > getUsefulBytes(Buffer.concat(parts, 10))) {
      break
    }
  }
  return Buffer.concat(parts)
}

// How JPEG, PNG, GIF, WebP and AVIF files start. Others, like SVG, can be harmful.
const isImage = /^(\xff\xd8\xff|\x89PNG|GIF8|RIFF[^]{4}WEBP|[^]{4}ftypavi[fs])/

/**
 * Makes a small copy of a picture on any server, as WebP in Base64. Of a GIF, it only
 * has the first image. Pictures do not change, so this gets each one once a month.
 *
 * Only for addresses that are in a post, or anyone could let the server get anything.
 */
export const makeCopy = keep("copy", 30, async (address: string) => {
  const url = new URL(address)
  if (!(await isPublic(url))) {
    throw new Error("The address is not public")
  }

  const response = await fetch(url, {
    cache: "no-store",
    headers: { Accept: "image/avif,image/webp,image/*" },
    // It could lead to an address that is not public
    redirect: "error",
    // Small servers can be slow, mostly when a page needs many of their images
    signal: AbortSignal.timeout(10_000),
  })
  if (!response.ok) {
    throw new Error(`Request for image failed with status ${response.status}`)
  }

  const file = await read(response)
  if (!isImage.test(file.toString("latin1", 0, 12))) {
    throw new Error("The file is not an image")
  }

  const options = { limitInputPixels: 60_000_000, failOn: "none" } as const
  const image = sharp(file, options)
    .autoOrient()
    // Long comics have to stay readable, so mostly limit the width
    .resize(maxWidth, 8000, { fit: "inside", withoutEnlargement: true })
  let copy = await image.webp({ quality: 85 }).toBuffer()
  if (copy.length > maxKeptBytes) {
    copy = await image.webp({ quality: 50 }).toBuffer()
  }
  return copy.toString("base64")
})

/** Stands for the address of a picture in that of its copy */
export function getKey(address: string) {
  return createHash("sha256").update(address).digest("hex").slice(0, 16)
}
