/**
 * Header facts of a still image, read without decoding its pixels.
 *
 * To get the display size, swap `width` and `height` when
 * {@linkcode ImageInfo.rotationDegrees} is 90 or 270.
 *
 * @see {@linkcode MediaInfo.image}
 */
export interface ImageInfo {
  /** Stored width in pixels, before {@linkcode ImageInfo.rotationDegrees} is applied. */
  readonly width: number
  /** Stored height in pixels, before {@linkcode ImageInfo.rotationDegrees} is applied. */
  readonly height: number
  /**
   * Clockwise rotation in degrees (0, 90, 180 or 270) that the EXIF
   * orientation asks for on display. 0 when the image has no orientation tag.
   */
  readonly rotationDegrees: number
  /**
   * Whether the EXIF orientation mirrors the image horizontally. The mirror
   * applies before the rotation.
   */
  readonly isMirrored: boolean
}
