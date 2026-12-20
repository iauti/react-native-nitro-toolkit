/**
 * Where a photo or video was captured, in WGS 84 coordinates.
 *
 * @see {@linkcode MediaInfo.location}
 * @see {@linkcode LibraryAssetInfo.location}
 */
export interface GeoLocation {
  /** Latitude in degrees, from -90 to 90. Positive is north of the equator. */
  readonly latitude: number
  /** Longitude in degrees, from -180 to 180. Positive is east of Greenwich. */
  readonly longitude: number
  /** Altitude in meters above sea level; negative is below. Missing when not recorded. */
  readonly altitude?: number
}
