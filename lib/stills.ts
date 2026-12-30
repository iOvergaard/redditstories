/** Where sites have a picture of each video, with the best one first */
const sites: [video: RegExp, stills: string[]][] = [
  [
    /^https:\/\/(?:(?:www\.|m\.)?youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|live\/|embed\/)|youtu\.be\/)([\w-]{11})/,
    // Old videos only have the small one
    [
      "https://i.ytimg.com/vi/$1/hq720.jpg",
      "https://i.ytimg.com/vi/$1/mqdefault.jpg",
    ],
  ],
  [
    /^https:\/\/i\.imgur\.com\/(\w+)\.(?:gifv|mp4|webm)$/,
    ["https://i.imgur.com/$1h.jpg"],
  ],
  [
    /^https:\/\/media\.redgifs\.com\/(\w+)(?:-\w+)?\.mp4$/,
    ["https://media.redgifs.com/$1-poster.jpg"],
  ],
  [
    // Any Lemmy server
    /^(https:\/\/[^/]+\/pictrs\/image\/[\w-]+\.(?:mp4|webm))$/,
    ["$1?format=jpg&thumbnail=1024"],
  ],
]

/** Finds pictures of a video, as our server cannot make those itself */
export function findStills(address?: string) {
  return sites.flatMap(([video, stills]) => {
    const name = video.exec(address ?? "")?.[1]
    return name ? stills.map(still => still.replace("$1", name)) : []
  })
}
