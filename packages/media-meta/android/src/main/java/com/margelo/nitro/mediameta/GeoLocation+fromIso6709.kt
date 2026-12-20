package com.margelo.nitro.mediameta

/** A signed decimal: `+37.4219`, `-122.0840`, `+010`. A `CRS…` suffix has no sign and is skipped. */
private val ISO6709_COMPONENT = Regex("[+-][0-9]+(?:\\.[0-9]+)?")
private const val MAX_LATITUDE = 90.0
private const val MAX_LONGITUDE = 180.0

/**
 * Parses the decimal-degrees form of ISO 6709, such as `+37.4219-122.0840+010.000/`.
 * Other forms (degrees and minutes) give out-of-range numbers and return `null`.
 * The iOS parser applies the same rules.
 */
internal fun GeoLocation.Companion.fromIso6709(value: String): GeoLocation? {
  val numbers = ISO6709_COMPONENT.findAll(value.substringBefore('/'))
    .mapNotNull { it.value.toDoubleOrNull() }
    .toList()
  if (numbers.size < 2) return null
  val (latitude, longitude) = numbers
  if (kotlin.math.abs(latitude) > MAX_LATITUDE || kotlin.math.abs(longitude) > MAX_LONGITUDE) return null
  return GeoLocation(latitude, longitude, numbers.getOrNull(2))
}
