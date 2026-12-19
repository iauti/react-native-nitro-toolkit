package com.margelo.nitro.mediasaver

import android.content.ContentValues
import android.os.Build
import android.provider.MediaStore
import androidx.annotation.Keep
import androidx.annotation.RequiresApi
import com.facebook.proguard.annotations.DoNotStrip
import com.margelo.nitro.NitroModules
import com.margelo.nitro.core.Promise

/** Nitro creates this class by name from C++, so R8 must not remove or rename it. */
@DoNotStrip
@Keep
class HybridMediaLibraryWriter : HybridMediaLibraryWriterSpec() {
  override fun saveFile(options: SaveFileOptions): Promise<String> = Promise.parallel {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) {
      throw MediaSaverException.unavailable("saving needs Android 10 or newer")
    }
    save(options)
  }

  @RequiresApi(Build.VERSION_CODES.Q)
  private fun save(options: SaveFileOptions): String {
    val resolver = NitroModules.applicationContext?.contentResolver
      ?: throw MediaSaverException.unavailable("React Native is not running")
    options.album?.let { album ->
      if (album.isBlank() || album.contains('/') || album == "." || album == "..") {
        throw MediaSaverException.invalidAlbum("album must be one folder name")
      }
    }
    val source = MediaSource(resolver, options.uri)

    return source.open().use { input ->
      val values = ContentValues().apply {
        put(MediaStore.MediaColumns.DISPLAY_NAME, source.name)
        source.mimeType?.let { put(MediaStore.MediaColumns.MIME_TYPE, it) }
        val folders = listOfNotNull(options.collection.directory(), options.album)
        put(MediaStore.MediaColumns.RELATIVE_PATH, folders.joinToString("/"))
        // Other apps do not see the item until it is complete.
        put(MediaStore.MediaColumns.IS_PENDING, 1)
      }
      val item = try {
        resolver.insert(options.collection.contentUri(), values)
      } catch (error: IllegalArgumentException) {
        throw MediaSaverException.unsupported("this collection does not accept ${source.name}", error)
      } ?: throw MediaSaverException.io("MediaStore did not create the item")

      try {
        val output = resolver.openOutputStream(item) ?: throw MediaSaverException.io("cannot write the item")
        output.use { input.copyTo(it) }
        val published = ContentValues().apply { put(MediaStore.MediaColumns.IS_PENDING, 0) }
        resolver.update(item, published, null, null)
      } catch (error: Exception) {
        resolver.delete(item, null, null)
        throw error as? MediaSaverException ?: MediaSaverException.io("cannot save ${source.name}", error)
      }
      item.toString()
    }
  }
}
