package com.margelo.nitro.cookiestore

import android.os.Handler
import android.os.Looper
import android.webkit.CookieManager
import androidx.annotation.Keep
import com.facebook.proguard.annotations.DoNotStrip
import com.margelo.nitro.core.Promise
import java.net.URI
import java.net.URISyntaxException

/** Nitro creates this class by name from C++, so R8 must not remove or rename it. */
@DoNotStrip
@Keep
class HybridCookieStore : HybridCookieStoreSpec() {
  private val manager: CookieManager
    get() = try {
      CookieManager.getInstance()
    } catch (error: RuntimeException) {
      throw CookieStoreException.unavailable("the device has no web view", error)
    }

  override fun getCookies(url: String): Promise<Array<Cookie>> = Promise.parallel {
    httpUrl(url)
    cookies(url).map { (name, value) -> Cookie(name, value, null, null, null, null, null) }.toTypedArray()
  }

  override fun clearCookies(url: String): Promise<Unit> = Promise.parallel {
    val parsed = httpUrl(url)
    cookies(url).forEach { (name, _) ->
      ExpiredCookies.of(name, parsed).forEach { manager.setCookie(url, it) }
    }
    manager.flush()
  }

  override fun clearAllCookies(): Promise<Unit> {
    val promise = Promise<Unit>()
    // The callback of CookieManager needs a thread with a looper.
    Handler(Looper.getMainLooper()).post {
      try {
        manager.removeAllCookies {
          manager.flush()
          promise.resolve(Unit)
        }
      } catch (error: CookieStoreException) {
        promise.reject(error)
      }
    }
    return promise
  }

  private fun cookies(url: String): List<Pair<String, String>> =
    manager.getCookie(url).orEmpty().split("; ").filter(String::isNotEmpty).map { pair ->
      pair.substringBefore('=') to pair.substringAfter('=', "")
    }

  private fun httpUrl(text: String): URI {
    val url = try {
      URI(text)
    } catch (error: URISyntaxException) {
      throw CookieStoreException.invalidUrl("the URL is malformed", error)
    }
    val isHttp = url.scheme.equals("http", ignoreCase = true) || url.scheme.equals("https", ignoreCase = true)
    if (!isHttp || url.host == null) throw CookieStoreException.invalidUrl("expected an http:// or https:// URL")
    return url
  }
}
