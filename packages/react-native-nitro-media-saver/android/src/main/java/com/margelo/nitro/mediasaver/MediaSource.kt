package com.margelo.nitro.mediasaver

import android.content.ContentResolver
import android.net.Uri
import android.provider.OpenableColumns
import android.webkit.MimeTypeMap
import java.io.File
import java.io.FileNotFoundException
import java.io.InputStream

/** The file to save, from a path or from another app. */
internal class MediaSource(private val resolver: ContentResolver, uri: String) {
  private val uri: Uri = if (uri.startsWith("/")) Uri.fromFile(File(uri)) else Uri.parse(uri)
  private val isContent = this.uri.scheme == ContentResolver.SCHEME_CONTENT

  init {
    if (!isContent && this.uri.scheme != ContentResolver.SCHEME_FILE) {
      throw MediaSaverException.invalidUri("expected a file:// or content:// URI, or an absolute path")
    }
  }

  val name: String by lazy {
    val displayName = if (isContent) {
      resolver.query(this.uri, arrayOf(OpenableColumns.DISPLAY_NAME), null, null, null)?.use { cursor ->
        if (cursor.moveToFirst()) cursor.getString(0) else null
      }
    } else {
      null
    }
    displayName ?: this.uri.lastPathSegment?.substringAfterLast('/')
      ?: throw MediaSaverException.invalidUri("the URI has no file name")
  }

  val mimeType: String? by lazy {
    val extension = name.substringAfterLast('.', "").lowercase()
    (if (isContent) resolver.getType(this.uri) else null)
      ?: MimeTypeMap.getSingleton().getMimeTypeFromExtension(extension)
  }

  fun open(): InputStream = try {
    resolver.openInputStream(uri) ?: throw MediaSaverException.notFound(uri.toString())
  } catch (error: FileNotFoundException) {
    throw MediaSaverException.notFound(uri.toString(), error)
  }
}
