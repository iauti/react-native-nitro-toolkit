package com.margelo.nitro.share

internal object MimeTypes {
  const val ANY = "*/*"

  /** The narrowest type that includes all [types]: `image/png` and `image/jpeg` give `image/` + `*`. */
  fun common(types: List<String>): String {
    types.distinct().singleOrNull()?.let { return it }
    val major = types.map { it.substringBefore('/') }.distinct().singleOrNull()
    return if (major == null) ANY else "$major/*"
  }
}
