package com.margelo.nitro.share

internal class ShareException(code: String, detail: String, cause: Throwable? = null) :
  RuntimeException("[share/$code] $detail", cause) {
  companion object {
    fun invalidUri(detail: String, cause: Throwable? = null) = ShareException("invalid-uri", detail, cause)
    fun notFound(detail: String, cause: Throwable? = null) = ShareException("not-found", detail, cause)
    fun noApp(detail: String, cause: Throwable? = null) = ShareException("no-app", detail, cause)
    fun unavailable(detail: String, cause: Throwable? = null) = ShareException("unavailable", detail, cause)
  }
}
