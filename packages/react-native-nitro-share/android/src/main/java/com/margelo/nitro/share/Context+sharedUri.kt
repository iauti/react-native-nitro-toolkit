package com.margelo.nitro.share

import android.content.ContentResolver
import android.content.Context
import android.net.Uri
import androidx.core.content.FileProvider
import java.io.File

/** Returns a `content://` URI that another app can read after a grant. */
internal fun Context.sharedUri(uri: String): Uri {
  val parsed = Uri.parse(uri)
  if (parsed.scheme == ContentResolver.SCHEME_CONTENT) return parsed

  val path = if (uri.startsWith("/")) uri else parsed.path.takeIf { parsed.scheme == ContentResolver.SCHEME_FILE }
  if (path == null) throw ShareException.invalidUri("expected a file:// or content:// URI, or an absolute path")
  val file = File(path)
  if (!file.isFile) throw ShareException.notFound(path)
  return try {
    FileProvider.getUriForFile(this, "$packageName.nitroshare.fileprovider", file)
  } catch (error: IllegalArgumentException) {
    throw ShareException.invalidUri("the file is outside the storage of the app", error)
  }
}
