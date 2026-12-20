package com.margelo.nitro.mediameta

internal class MediaMetaException(
  code: MediaMetaErrorCode,
  detail: String,
  cause: Throwable? = null,
) : RuntimeException("[$ERROR_PREFIX/${code.wire}] $detail", cause) {
  companion object {
    private const val ERROR_PREFIX = "media-meta"

    fun invalidUri(detail: String, cause: Throwable? = null) =
      MediaMetaException(MediaMetaErrorCode.INVALID_URI, detail, cause)

    fun notFound(detail: String, cause: Throwable? = null) =
      MediaMetaException(MediaMetaErrorCode.NOT_FOUND, detail, cause)

    fun permission(detail: String, cause: Throwable? = null) =
      MediaMetaException(MediaMetaErrorCode.PERMISSION, detail, cause)

    fun unreadable(detail: String, cause: Throwable? = null) =
      MediaMetaException(MediaMetaErrorCode.UNREADABLE, detail, cause)

    fun timeout(detail: String, cause: Throwable) = MediaMetaException(MediaMetaErrorCode.TIMEOUT, detail, cause)

    fun unavailable(detail: String) = MediaMetaException(MediaMetaErrorCode.UNAVAILABLE, detail)
  }
}
