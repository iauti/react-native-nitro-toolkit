package com.margelo.nitro.mediameta

import android.media.MediaFormat

/** Containers store some keys (frame rate) as int and others as float; read either. */
internal fun MediaFormat.numberOrNull(key: String): Double? {
  if (!containsKey(key)) return null
  val value = try {
    getInteger(key).toDouble()
  } catch (_: ClassCastException) {
    try {
      getFloat(key).toDouble()
    } catch (_: ClassCastException) {
      return null
    }
  }
  return value.takeIf { it > 0 }
}

/** An integer key such as `KEY_PROFILE`, or `null` when the format lacks it. */
internal fun MediaFormat.integerOrNull(key: String): Int? = if (containsKey(key)) getInteger(key) else null
