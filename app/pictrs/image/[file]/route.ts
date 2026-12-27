import { getVideo } from "@/lib/lemmy"

type Context = {
  params: Promise<{ file: string }>
}

// The time includes sending the video, which is slow on a slow connection
export const maxDuration = 60

/**
 * iPhones only play videos from servers that can send a part of a file, and
 * Lemmy always sends all of it. So get the video here and send the part.
 */
export async function GET(request: Request, { params }: Context) {
  const { file } = await params
  const video = await getVideo(file)

  if (!video) {
    return new Response("Not Found", { status: 404 })
  }

  const headers = {
    "Accept-Ranges": "bytes",
    // Only for the browser, as a shared cache could mix up the parts
    "Cache-Control": "private, max-age=604800, immutable",
    "Content-Type": video.type,
  }

  // Either "bytes=start-end", "bytes=start-" or "bytes=-length"
  const range = request.headers.get("Range")?.match(/^bytes=(\d*)-(\d*)$/)
  if (!range || (!range[1] && !range[2])) {
    return new Response(video, {
      headers: { ...headers, "Content-Length": String(video.size) },
    })
  }

  const last = video.size - 1
  const start = range[1]
    ? Number(range[1])
    : Math.max(video.size - Number(range[2]), 0)
  const end = range[1] && range[2] ? Math.min(Number(range[2]), last) : last

  if (start > end) {
    return new Response(null, {
      status: 416,
      headers: { "Content-Range": `bytes */${video.size}` },
    })
  }

  return new Response(video.slice(start, end + 1, video.type), {
    status: 206,
    headers: {
      ...headers,
      "Content-Length": String(end - start + 1),
      "Content-Range": `bytes ${start}-${end}/${video.size}`,
    },
  })
}
