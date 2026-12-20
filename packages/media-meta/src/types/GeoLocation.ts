/**
 * Where a photo or video was captured, in WGS 84 degrees.
 *
 * @see `MediaInfo.location`
 */
export interface GeoLocation {
  /** Degrees north of the equator; negative is south. */
  readonly latitude: number
  /** Degrees east of Greenwich; negative is west. */
  readonly longitude: number
  /** Metres above sea level, when recorded. */
  readonly altitude?: number
}
