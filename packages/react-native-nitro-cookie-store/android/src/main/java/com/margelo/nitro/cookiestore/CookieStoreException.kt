package com.margelo.nitro.cookiestore

internal class CookieStoreException(code: String, detail: String, cause: Throwable? = null) :
  RuntimeException("[cookie-store/$code] $detail", cause) {
  companion object {
    fun invalidUrl(detail: String, cause: Throwable? = null) = CookieStoreException("invalid-url", detail, cause)
    fun unavailable(detail: String, cause: Throwable? = null) = CookieStoreException("unavailable", detail, cause)
  }
}
