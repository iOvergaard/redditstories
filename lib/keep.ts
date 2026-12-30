import "server-only"

import { unstable_cache } from "next/cache"

/**
 * Keeps what a function returns, also after an update of the app, so that others get
 * each request once. It does not keep errors.
 *
 * Next.js names what it keeps after the compiled code of the function, which can be
 * different after every update. This uses only the name, so choose another one after
 * changing what the function returns.
 */
export function keep<Args extends unknown[], Result>(
  name: string,
  days: number | false,
  // eslint-disable-next-line no-unused-vars -- This is only a type
  get: (...args: Args) => Promise<Result>,
) {
  return unstable_cache(
    Object.assign((...args: Args) => get(...args), { toString: () => name }),
    [name],
    { revalidate: days && days * 86_400 },
  )
}
