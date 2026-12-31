package com.margelo.nitro.video

import android.net.Uri
import java.io.File

/** A `file://` URI, an absolute path or a `content://` URI. */
internal fun String.toSourceUri(): Uri {
  val uri = Uri.parse(this)
  return when {
    startsWith("/") -> Uri.fromFile(File(this))
    uri.scheme == "file" && !uri.path.isNullOrEmpty() -> uri
    uri.scheme == "content" -> uri
    else -> throw VideoException.invalidUri("not a file://, content:// URI or absolute path: $this")
  }
}

/** A `file://` URI or an absolute path. */
internal fun String.toOutputFile(): File {
  val uri = Uri.parse(this)
  return when {
    startsWith("/") -> File(this)
    uri.scheme == "file" && !uri.path.isNullOrEmpty() -> File(uri.path!!)
    else -> throw VideoException.invalidUri("output must be a file:// URI or an absolute path: $this")
  }
}
