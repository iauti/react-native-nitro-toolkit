package com.margelo.nitro.mediameta

import android.webkit.MimeTypeMap

/** The MIME type Android registers for a file name's extension, such as `video/mp4` for `clip.MP4`. */
internal fun mimeTypeFromFileName(name: String): String? {
  val extension = name.substringAfterLast('.', "").lowercase()
  return MimeTypeMap.getSingleton().getMimeTypeFromExtension(extension)
}
