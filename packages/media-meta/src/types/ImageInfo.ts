/**
 * Header facts of a still image, read without decoding its pixels.
 *
 * @see `MediaInfo.image`
 */
export interface ImageInfo {
  /** Stored width in pixels, before {@linkcode ImageInfo.rotationDegrees} is applied. */
  readonly width: number
  /** Stored height in pixels, before {@linkcode ImageInfo.rotationDegrees} is applied. */
  readonly height: number
  /** Clockwise rotation (0, 90, 180 or 270) the EXIF orientation asks for on display. */
  readonly rotationDegrees: number
  /** Whether the EXIF orientation mirrors the image horizontally; the mirror applies before the rotation. */
  readonly isMirrored: boolean
}
