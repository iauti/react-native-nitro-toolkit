import { Cookies, getCookieStoreErrorCode, type Cookie } from '../src/index'

// Compile-time contract: the README example must type-check.
export async function signOut(url: string): Promise<void> {
  const cookies: Cookie[] = await Cookies.getCookies(url)
  if (cookies.some((cookie) => cookie.name === 'session')) {
    await Cookies.clearCookies(url)
  }
}

export const isInvalidUrl = (error: unknown): boolean =>
  getCookieStoreErrorCode(error) === 'invalid-url'
