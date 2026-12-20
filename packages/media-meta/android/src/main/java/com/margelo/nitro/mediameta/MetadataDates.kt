package com.margelo.nitro.mediameta

import java.text.ParsePosition
import java.text.SimpleDateFormat
import java.time.Instant
import java.util.Locale
import java.util.TimeZone

internal object MetadataDates {
  private const val EXIF_PATTERN = "yyyy:MM:dd HH:mm:ss"
  /** `±HH:MM` up to 14 hours, the largest offset in use. The iOS parser has the same pattern. */
  private val EXIF_OFFSET = Regex("[+-](0[0-9]|1[0-4]):[0-5][0-9]")
  private val RETRIEVER_PATTERNS = listOf("yyyyMMdd'T'HHmmss.SSS'Z'", "yyyyMMdd'T'HHmmss'Z'")
  private val UTC: TimeZone = TimeZone.getTimeZone("UTC")

  /** Containers without a date store 1904-01-01 or 1970-01-01; anything before this is a placeholder. */
  private val EARLIEST_REAL_DATE: Instant = Instant.parse("1971-01-01T00:00:00Z")

  /**
   * EXIF `DateTimeOriginal` (`yyyy:MM:dd HH:mm:ss`) with optional
   * `OffsetTimeOriginal` (`+02:00`). Without an offset the wall-clock time is
   * read in the device's time zone, which is what the camera most likely used.
   * Placeholder dates become `null`.
   */
  fun parseExif(value: String, offset: String?): Instant? {
    val zone = offset?.takeIf(EXIF_OFFSET::matches)?.let { TimeZone.getTimeZone("GMT$it") }
    return parse(value.trim(), EXIF_PATTERN, zone ?: TimeZone.getDefault())?.takeIf(::isRealDate)
  }

  /** MediaMetadataRetriever `METADATA_KEY_DATE`, such as `20240501T101500.000Z`; placeholders become `null`. */
  fun parseRetriever(value: String): Instant? =
    RETRIEVER_PATTERNS.firstNotNullOfOrNull { parse(value, it, UTC) }?.takeIf(::isRealDate)

  private fun isRealDate(instant: Instant): Boolean = instant.isAfter(EARLIEST_REAL_DATE)

  private fun parse(value: String, pattern: String, zone: TimeZone): Instant? {
    val format = SimpleDateFormat(pattern, Locale.US).apply {
      timeZone = zone
      isLenient = false
    }
    val position = ParsePosition(0)
    val date = format.parse(value, position) ?: return null
    return if (position.index == value.length) date.toInstant() else null
  }
}
