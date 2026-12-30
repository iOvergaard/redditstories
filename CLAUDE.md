# RedditStories

A reading app for phones. It shows text posts from story communities in full, on
one plain page, without the interface of the site they come from. There is no
login, voting, posting or database.

## What matters

1. **It is for reading a few stories in bed.** A shortcut continues where the reader
   stopped. Never lose that place, and add nothing that asks for attention.
2. **It works on a slow connection.** The server does the work (fetching,
   Markdown to HTML, resizing images) and the phone downloads as little as
   possible. Measure what a change adds to the download.
3. **It works without a connection.** Communities can be saved to the phone
   before a flight.
4. **Addresses are interchangeable with the source.** Replace the domain of a
   Lemmy address with this app's domain and it should show the same thing. This works for
   communities, posts and comments, but the app ignores `?sort=`, leaves out pinned
   posts, which are mostly rules, and has no pages for people.
5. **It reads like Medium.** The typography was carefully made to match
   Medium.com: the fonts, sizes, line heights, letter spacing, justified text and
   hyphenation in `app/global.css`, `components/Post.module.css` and
   `components/PostText.module.css`. Preserve it, also when improving other
   things, and ask before changing any of it. The letters are large on purpose, for
   reading in bed. Only code and drawings made of letters are not justified, as that
   pulls them apart.

It is also a playground for new Next.js features, so trying one is welcome when
it helps with the points above.

Communities with pictures, GIFs and videos have no shortcuts, but have to keep
working well. They are part of the playground, so include them when testing.

## Background

The app read Reddit's public JSON feeds until Reddit blocked anonymous access.
RSS was shut down as well and the public API is closing, so do not go back to
Reddit. It reads from [Lemmy](https://join-lemmy.org) now, which has a similar
structure and an open API. The name is from the Reddit days.

## How it works

| Address                | File                               | Shows                                 |
| ---------------------- | ---------------------------------- | ------------------------------------- |
| `/`                    | `app/page.tsx`                     | Search and shortcuts (`lib/links.ts`) |
| `/c/name`              | `app/c/[...slugs]/page.tsx`        | A community, also `/c/name@server`    |
| `/c/name?pageCursor=`  | `app/c/[...slugs]/page.tsx`        | The next page of a community          |
| `/c/name?view=collage` | `app/collage/[...slugs]/page.tsx`  | The pictures of a community           |
| `/post/123`            | `app/post/[id]/page.tsx`           | One post                              |
| `/comment/123`         | `app/comment/[id]/page.tsx`        | Opens the post it belongs to          |
| `/search?q=`           | `app/search/page.tsx`              | Communities on all servers            |
| `/saved`               | `app/saved/page.tsx`               | What is saved on this phone           |
| `/r/name`              | `next.config.js`                   | Redirects to `/c/name`                |
| `/pictrs/image/file`   | `app/pictrs/image/[file]/route.ts` | A video that Lemmy is hosting         |
| `/copy/123/key`        | `app/copy/[post]/[key]/route.ts`   | A small copy of a picture in a post   |

- `lib/lemmy.ts` is the only file that knows Lemmy's API. It turns the answers
  into the `Post` type that the components use.
- Lemmy is spread over many servers. `LEMMY_HOST` keeps copies of what the others
  have, so the app reads everything from there, even when the other server is gone.
- `lemmit.online` copied stories from Reddit until August 2026 and gets no new ones.
  Its communities are read from there, as `LEMMY_HOST` has few of its posts. It lost
  some of them, like the tech support tales, so `moved` in `lib/lemmy.ts` lists the
  servers that kept a copy. Their pages have numbers, as a cursor only works
  on the server that made it, and start with the oldest story, like a book.
  Its bot cut stories at 10,000 characters, which about three in ten reach. Those
  say so and link to the rest. The author and full title are in the bot's intro,
  which `describeArchive` takes out of the text.
- Lemmy does not let anonymous visitors search for adult communities, so
  `findCommunities` also asks `fedinsfw.app`, and shows those that have a copy.
- `LEMMY_HOST` selects the Lemmy server, `lemmy.world` by default. It is read in
  `next.config.js`.
- Pages are cached. After five minutes the next visit still gets the old page, however old
  it is, and only makes the server get a new one. So the home page asks for the communities
  on the screen (`usePrepare`), and a tap five seconds later shows what is new.
- The Bastard Operator From Hell (`lib/bofh.ts`) comes from the site of its author,
  whose old FAQ asks to show his name, his copyright and who owns the electronic
  rights, and to leave the text unchanged. Keep that credit on every page.
  Later episodes belong to The Register, so the last page links to the one there that
  resolves its cliffhanger. His site is small and has no HTTPS, so `lib/keep.ts` keeps each
  episode for good. It keeps the story and not the answer, which can be a page with an
  error. They are not in this repository, as it is public and the stories are his.
  Episodes have a year and a number, but no date.
- The original BOFH stories, which began on Usenet in 1992, are under 2000 on that site.
  They have a page of their own, as the first one of 1995 says that he is back. Seven
  that the author's site does not have come from the archive of a fan.
- Archives always start with the same stories, so `lib/place.ts` remembers on the
  phone where the reader stopped, up to the line. The shortcut continues there, and
  saving for offline starts there. Other communities open with their newest stories.
- `ReadingPlace` keeps the address of the page at the story that is being read, so
  the back button and a reload also return there. A place that is further on is only
  replaced once the reader is reading elsewhere, and not by opening a page. Only
  going on to the next page moves it right away, to the first story there. Going back
  without reading there restores it.
- Mistakes happen when tired, like tapping on "Start again" or a wrong number. A jump to
  another page keeps the place from before it (`skipped`), and the home page leads back to
  it until the reader goes on to the next page.
- There is no account to restore a place from. `SendPlace` shares its address, which
  another device remembers after opening it. On iPhones that opens Safari and not
  the app on the Home Screen, so `GoToStory` opens a story by its number there.
- Every community has the same row of icons (`Controls`), as a list and as a collage. An
  icon has no text, so give it a label. `ViewLink` leads back to the line in an archive,
  as looking at the pictures is not reading.
- `lib/view.ts` remembers on the phone whether the reader last chose the list or the
  collage of each community. Both have the same address, so Esc and the back button leave
  the community. Links in the app ask for a view with `?view=`, which `ViewLink` removes
  after the page has arrived. For all other addresses, `next.config.js` keeps the choice
  in a cookie that is only sent for that community, so the phone never gets both. A link
  to a story always asks for the list. Old links with `?view=collage` still work.
- Every community has a collage, also those for reading, as some of their posts have
  pictures.
  `lib/collage.ts` finds the pictures and their proportions on the server. From those,
  the styles alone make rows that fill the width, so nothing moves while loading. It
  calculates the same rows for a phone, to tell the browser which size of each picture
  to download.
- `PictureViewer` shows one picture of the collage at a time. The address names it
  (`#photo-123`), so the back button closes it. It only exists while it is open, and
  shows the small picture until the large one arrives. What the reader taps on plays
  right away, but a swipe to a video or a GIF downloads nothing but a still.
- Lemmy has no small version of many pictures, so `lib/copy.ts` makes one. `/copy` finds
  the picture by its key in the post, and never gets an address from the visitor.
- Lemmy's own copy of a picture is 512 pixels at most. The lists use it, as it is small, but
  `PictureViewer` shows a larger one (`large`).
- Some posts in ordinary communities are marked as adult. Lemmy hides those from visitors
  without an account. The app shows them with "NSFW" and lets their pictures wait for a tap.
- The server cannot make a still of a video. `lib/stills.ts` knows where YouTube, Imgur,
  RedGifs and all Lemmy servers have one. Others, like Catbox, only show a title.
- Esc closes a picture and otherwise goes back (`EscapeKey`), but not out of the app.
- "Save for offline" (`lib/saved.ts`) stores four pages of a community, starting where the
  reader is in an archive, with their images, scripts and styles in a cache of its own.
  `public/sw.js` shows them when the connection fails or takes more than five seconds.
  Videos, GIFs, the collage and images that the server does not load are not saved. Failed
  downloads are tried three more times. Offline, the collage shows the saved list.
- The saved copy also shows when the server fails, or when the connection is lost halfway
  through a page (`reloadWhenCut`). A page that is not saved keeps its address and opens
  when the connection is back (`MissingPage`).

## Easy to break

- **Caching.** Pages are only cached because they export `generateStaticParams`
  and do not read `searchParams`. That is why a rewrite in `next.config.js`
  turns `?pageCursor=` into a part of the path.
- **Keeping.** Use `keep` and not `unstable_cache`, which forgets everything when the
  compiled code changes. Small servers then get all requests again.
- **Two views at one address.** The browser and Next.js keep pages by their address, so a
  link to the collage needs `?view=collage`. A page from before the choice can still come
  back with the back button, which `ViewLink` notices. Requests that are not a tap, like
  in `NextPageLink`, must not send or get cookies, or they undo the choice.
- **Prefetching.** Next.js downloads cached pages behind all visible links in full,
  so lists of communities use `CommunityLink`. This only shows once the pages are
  cached, so visit them before measuring a download.
- **Loading screens.** Do not add a `loading.tsx` or `Suspense` around stories.
  Next.js then shows the loading screen until all stories have arrived, which was
  five seconds on a slow connection. Without it, the first story shows right away.
- **Losing the place.** Try the back button, a reload, a second tab, an old link, a
  wrong number, the bare first page and a saved copy after changing `ReadingPlace`.
  Try a tap on a link while the next page is slow as well. Next.js forgets the tap when
  the address changes in the meantime, unless `replaceState` gets `history.state`.
- **Next page.** It is rarely cached, so `NextPageLink` lets the server make it when
  the reader comes close. This downloads nothing, but a tap no longer takes seconds.
  It has no `prefetch`, or Vercel sends the page twice after a tap.
- **Time limit.** Vercel stopped pages after ten seconds, and Lemmy alone can take
  that long to answer. That is why the pages export `maxDuration`.
- **Errors.** `lib/lemmy.ts` returns `null` only when something does not exist
  and throws on any other failure. Next.js then keeps serving the cached page
  during an outage, instead of caching "Not Found".
- **Images.** Anyone can post an image on Lemmy, so keep `next` and `sharp` up to date.
  Next.js only loads those that `LEMMY_HOST` itself is hosting, small versions from a few
  other large Lemmy servers (`IMAGE_HOSTS` in `next.config.js`) and our own copies. All
  others go through `lib/copy.ts`, which refuses private networks, redirects, large files
  and other types, like SVG. Do not let it get an address that is not in a post. When all
  of that fails, the browser loads the original after a tap. It also does so for GIFs, as
  Next.js does not resize them.
- **Images in text.** Lemmy has no galleries, so posts with several images have
  them in their text. `PostText` splits the text around them and shows them with
  `PostImage`, like the main image. The sanitizer still removes every other `img`,
  or anyone could make the phone load images from any server.
- **Placeholders.** Make them from the small versions that Lemmy offers. Originals
  and even some thumbnails are many megabytes each, and Vercel stopped image
  communities after ten seconds. They are kept for a day, or the servers would get the
  same requests every five minutes.
- **Stills.** Do not let Lemmy make them of a GIF (`?format=jpg`), as a large one takes it
  many seconds. `lib/copy.ts` only gets the start of the file, with the first image. The
  collage shows a title when all of it fails, such as for a GIF that is gone.
- **Videos** come from any server and must not preload. Even
  `preload="metadata"` downloaded megabytes for each video on the page.
- **Video pages.** A post can link to a page with a video, like RedGifs or YouTube.
  The app plays the file when Lemmy knows it (`embed_video_url`), and otherwise
  shows a link to the page.
- **Videos on iPhones** only play when the server answers range requests, which
  other browsers do not need. `lemmy.world` does not, so `app/pictrs` does it.
- **Offline.** The service worker is only registered when something is saved, so
  that other visitors do not download it. It answers with HTML when Next.js asks
  for its own format, which makes Next.js load the page in the normal way. Test it
  by saving, stopping the server and restarting the browser.
- **Saving twice.** It goes on while the reader opens other pages, so `lib/saved.ts` knows
  what is being saved and not the button. Every copy removes only those from before it.
- **Many requests at once.** Lemmy refuses some of those with status 503, so ask for one
  thing at a time and try again after a moment.
- **Storage on iPhones.** The app on the Home Screen does not see what was saved
  in Safari, and Safari removes it after a week without visits.
- **Story numbers.** Places on phones and links that were sent contain the page and
  the number of a story. They point elsewhere when the order of an archive or the
  number of stories on a page changes.
- **Adult posts** are left out by Lemmy unless a request has `show_nsfw`.
- **Dates.** The server does not know the visitor's time zone. `DateTime`
  corrects the text with an inline script to avoid a hydration error.
- **Post text** is untrusted. It has to go through `sanitize-html`, and a large table,
  much emphasis or hundreds of images can keep the server busy until it stops, so
  `PostText` limits these. Lemmy's spoilers (`::: spoiler Title`) are not Markdown, so it
  adds them.
- **Words like `<sigh>`** are common in stories and look like HTML, which the sanitizer
  removes without a trace. `PostText` keeps all that are not in its list of real tags.

## Working on it

Use Yarn 1 and Node.js 22.13 or later.

```bash
yarn dev
yarn build         # Also checks the types
yarn lint
yarn test          # Builds and starts the app itself, takes about two minutes
npx prettier --check app components lib tests playwright.config.ts
```

The tests in `tests/` read stories in a phone-sized browser, which
`npx playwright install chromium` gets the first time. They use a production build,
because caching, prefetching and offline behaviour are different in `yarn dev`. Do
the same when checking something by hand, with `yarn build && yarn start`.

- `yarn test tests/place.spec.ts` runs one file, and `BASE_URL=https://... yarn test`
  tests another address without building anything.
- Run them by hand and not on every push. The stories come from small servers that
  volunteers run, which is also why a test can fail when one of those is down.
- They wait as long as a reader would, since many mistakes were in the timing. Do not
  let failed tests run again by themselves, as that would hide those.

It is hosted on Vercel, which deploys `main` and makes a preview of every other
branch that is pushed.

## Next steps

Nothing is planned. Fix what gets in the way of reading.

For the playground, consider Cache Components, which will be the default in
Next.js 17. It has to fetch at least one community during the build.

@AGENTS.md
