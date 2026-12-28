# RedditStories

A reading app for phones. It shows text posts from story communities in full, on
one plain page, without the interface of the site they come from. There is no
login, voting, posting or database.

## What matters

1. **It works on a slow connection.** The server does the work (fetching,
   Markdown to HTML, resizing images) and the phone downloads as little as
   possible. Measure what a change adds to the download.
2. **It should end up working without a connection.** The goal is to save
   stories to the phone before a flight. This is not built yet.
3. **Addresses are interchangeable with the source.** Replace the domain of a
   Lemmy address with this app's domain and it should show the same thing.
4. **It reads like Medium.** The typography was carefully made to match
   Medium.com: the fonts, sizes, line heights, letter spacing, justified text and
   hyphenation in `app/global.css`, `components/Post.module.css` and
   `components/PostText.module.css`. Preserve it, also when improving other
   things, and ask before changing any of it.

It is also a playground for new Next.js features, so trying one is welcome when
it helps with the points above.

## Background

The app read Reddit's public JSON feeds until Reddit blocked anonymous access.
RSS was shut down as well and the public API is closing, so do not go back to
Reddit. It reads from [Lemmy](https://join-lemmy.org) now, which has a similar
structure and an open API. The name is from the Reddit days.

## How it works

| Address               | File                               | Shows                                 |
| --------------------- | ---------------------------------- | ------------------------------------- |
| `/`                   | `app/page.tsx`                     | Search and shortcuts (`lib/links.ts`) |
| `/c/name`             | `app/c/[...slugs]/page.tsx`        | A community, also `/c/name@server`    |
| `/c/name?pageCursor=` | `app/c/[...slugs]/page.tsx`        | The next page of a community          |
| `/post/123`           | `app/post/[id]/page.tsx`           | One post                              |
| `/search?q=`          | `app/search/page.tsx`              | Communities on all servers            |
| `/r/name`             | `next.config.js`                   | Redirects to `/c/name`                |
| `/pictrs/image/file`  | `app/pictrs/image/[file]/route.ts` | A video that Lemmy is hosting         |

- `lib/lemmy.ts` is the only file that knows Lemmy's API. It turns the answers
  into the `Post` type that the components use.
- Lemmy is spread over many servers. `LEMMY_HOST` keeps copies of what the others
  have, so the app reads everything from there, even when the other server is gone.
- `lemmit.online` copied stories from Reddit until August 2026 and gets no new ones.
  Its communities are read from there, as `LEMMY_HOST` has few of its posts.
- Lemmy does not let anonymous visitors search for adult communities, so
  `findCommunities` also asks `fedinsfw.app`, and shows those that have a copy.
- `LEMMY_HOST` selects the Lemmy server, `lemmy.world` by default. It is read in
  `next.config.js`.
- Pages are cached for five minutes after their first visit.

## Easy to break

- **Caching.** Pages are only cached because they export `generateStaticParams`
  and do not read `searchParams`. That is why a rewrite in `next.config.js`
  turns `?pageCursor=` into a part of the path.
- **Prefetching.** Next.js downloads cached pages behind all visible links in full,
  so lists of communities use `CommunityLink`. This only shows once the pages are
  cached, so visit them before measuring a download.
- **Time limit.** Vercel stopped pages after ten seconds, and Lemmy alone can take
  that long to answer. That is why the pages export `maxDuration`.
- **Errors.** `lib/lemmy.ts` returns `null` only when something does not exist
  and throws on any other failure. Next.js then keeps serving the cached page
  during an outage, instead of caching "Not Found".
- **Images.** Anyone can post an image on Lemmy. The server only loads those that
  `LEMMY_HOST` itself is hosting, so keep `next` and `sharp` up to date. Others
  are mostly large GIFs, which the browser loads after a tap.
- **Placeholders.** Make them from the small versions that Lemmy offers. Originals
  and even some thumbnails are many megabytes each, and Vercel stopped image
  communities after ten seconds.
- **Videos** come from any server and must not preload. Even
  `preload="metadata"` downloaded megabytes for each video on the page.
- **Videos on iPhones** only play when the server answers range requests, which
  other browsers do not need. `lemmy.world` does not, so `app/pictrs` does it.
- **Adult posts** are left out by Lemmy unless a request has `show_nsfw`.
- **Dates.** The server does not know the visitor's time zone. `DateTime`
  corrects the text with an inline script to avoid a hydration error.
- **Post text** is untrusted. It has to go through `sanitize-html`.

## Working on it

Use Yarn 1 and Node.js 22.13 or later.

```bash
yarn dev
yarn build         # Also checks the types
yarn lint
npx prettier --check app components lib
```

There are no automated tests. Check changes against `yarn build && yarn start`
in a phone-sized browser, because caching, prefetching and offline behaviour are
different in `yarn dev`.

It is hosted on Vercel, which deploys `main` and makes a preview of every other
branch that is pushed.

## Next steps

1. Save stories for reading offline. This needs a service worker, `useOffline`
   only waits for the connection to come back.
2. Fetch new stories on a schedule, so that they are ready before a visit.
3. Consider Cache Components, which will be the default in Next.js 17. It has to
   fetch at least one community during the build.

@AGENTS.md
