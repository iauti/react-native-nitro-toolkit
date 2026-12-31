package com.margelo.nitro.video

internal class VideoException(code: String, detail: String, cause: Throwable? = null) :
  RuntimeException("[video/$code] $detail", cause) {
  companion object {
    fun invalidUri(detail: String) = VideoException("invalid-uri", detail)
    fun invalidOptions(detail: String) = VideoException("invalid-options", detail)
    fun invalidState(detail: String) = VideoException("invalid-state", detail)
    fun notFound(detail: String, cause: Throwable? = null) = VideoException("not-found", detail, cause)
    fun unsupported(detail: String, cause: Throwable? = null) = VideoException("unsupported", detail, cause)
    fun failed(detail: String, cause: Throwable? = null) = VideoException("failed", detail, cause)
    fun cancelled() = VideoException("cancelled", "the compression was cancelled")
    fun unavailable(detail: String) = VideoException("unavailable", detail)
  }
}
