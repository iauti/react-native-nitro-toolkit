package com.margelo.nitro.mediameta

/** Error codes shared with iOS and the TS `MediaMetaErrorCode` type. */
internal enum class MediaMetaErrorCode(val wire: String) {
  INVALID_URI("invalid-uri"),
  NOT_FOUND("not-found"),
  PERMISSION("permission"),
  UNREADABLE("unreadable"),
  TIMEOUT("timeout"),
  UNAVAILABLE("unavailable"),
}
