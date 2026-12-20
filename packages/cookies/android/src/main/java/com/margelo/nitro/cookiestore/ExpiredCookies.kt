package com.margelo.nitro.cookiestore

import java.net.URI

internal object ExpiredCookies {
  /**
   * `Set-Cookie` values that remove the cookie [name] for [url]. Android does not report the domain
   * and the path of a cookie, so the list has every domain and path that can apply to the URL.
   */
  fun of(name: String, url: URI): List<String> {
    val labels = url.host.split('.')
    val domains = listOf("") + (0..labels.size - 2).map { "; Domain=" + labels.drop(it).joinToString(".") }
    val segments = url.rawPath.orEmpty().split('/').filter(String::isNotEmpty)
    val paths = (0..segments.size).flatMap { count ->
      val path = "/" + segments.take(count).joinToString("/")
      if (count == 0) listOf(path) else listOf(path, "$path/")
    }
    val secure = if (url.scheme.equals("https", ignoreCase = true)) "; Secure" else ""
    return domains.flatMap { domain -> paths.map { path -> "$name=; Max-Age=0; Path=$path$domain$secure" } }
  }
}
