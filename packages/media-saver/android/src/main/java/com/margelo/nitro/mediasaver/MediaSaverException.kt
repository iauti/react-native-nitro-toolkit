package com.margelo.nitro.mediasaver

internal class MediaSaverException(code: String, detail: String, cause: Throwable? = null) :
  RuntimeException("[media-saver/$code] $detail", cause) {
  companion object {
    fun invalidUri(detail: String, cause: Throwable? = null) = MediaSaverException("invalid-uri", detail, cause)
    fun notFound(detail: String, cause: Throwable? = null) = MediaSaverException("not-found", detail, cause)
    fun invalidAlbum(detail: String, cause: Throwable? = null) = MediaSaverException("invalid-album", detail, cause)
    fun unsupported(detail: String, cause: Throwable? = null) = MediaSaverException("unsupported", detail, cause)
    fun unavailable(detail: String, cause: Throwable? = null) = MediaSaverException("unavailable", detail, cause)
    fun io(detail: String, cause: Throwable? = null) = MediaSaverException("io", detail, cause)
  }
}
