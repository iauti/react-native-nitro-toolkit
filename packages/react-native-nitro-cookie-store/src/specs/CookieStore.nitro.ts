import type { HybridObject } from 'react-native-nitro-modules'
import type { Cookie } from '../types/Cookie'

export interface CookieStore
  extends HybridObject<{ ios: 'swift'; android: 'kotlin' }> {
  /** Returns the cookies that a request to this `http://` or `https://` URL sends. */
  getCookies(url: string): Promise<Cookie[]>
  /** Removes the cookies that a request to this URL sends. */
  clearCookies(url: string): Promise<void>
  /** Removes the cookies of all sites. */
  clearAllCookies(): Promise<void>
}
