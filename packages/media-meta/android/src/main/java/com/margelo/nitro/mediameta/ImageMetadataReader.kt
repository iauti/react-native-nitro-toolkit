package com.margelo.nitro.mediameta

import android.graphics.BitmapFactory
import androidx.exifinterface.media.ExifInterface

/** Reads an image's bounds and EXIF block; pixels are never decoded. */
internal object ImageMetadataReader {
  /** Returns `null` when the bytes are not an image the platform can bound. */
  fun read(source: MediaSource): MediaDetails? {
    val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
    source.open().use { BitmapFactory.decodeFileDescriptor(it.fileDescriptor, null, bounds) }
    if (bounds.outWidth <= 0 || bounds.outHeight <= 0) return null

    val exif = try {
      source.open().use { ExifInterface(it.fileDescriptor) }
    } catch (_: Exception) {
      // ponytail: a format ExifInterface does not parse still has bounds.
      null
    }
    val latLong = exif?.latLong
    return MediaDetails(
      kind = MediaKind.IMAGE,
      image = ImageInfo(
        width = bounds.outWidth.toDouble(),
        height = bounds.outHeight.toDouble(),
        // androidx applies the mirror first, then the rotation; iOS reports the same pair.
        rotationDegrees = exif?.rotationDegrees?.toDouble() ?: 0.0,
        isMirrored = exif?.isFlipped ?: false,
      ),
      capturedAt = exif?.getAttribute(ExifInterface.TAG_DATETIME_ORIGINAL)?.let {
        MetadataDates.parseExif(it, exif.getAttribute(ExifInterface.TAG_OFFSET_TIME_ORIGINAL))
      },
      location = latLong?.let {
        GeoLocation(it[0], it[1], exif.getAltitude(Double.NaN).takeUnless(Double::isNaN))
      },
      tags = MediaTags(
        title = null,
        artist = exif?.getAttribute(ExifInterface.TAG_ARTIST),
        album = null,
        make = exif?.getAttribute(ExifInterface.TAG_MAKE),
        model = exif?.getAttribute(ExifInterface.TAG_MODEL),
        software = exif?.getAttribute(ExifInterface.TAG_SOFTWARE),
      ),
    )
  }
}
