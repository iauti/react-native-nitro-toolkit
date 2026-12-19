package com.margelo.nitro.mediameta

import android.content.ContentResolver
import android.content.Context
import android.net.Uri
import android.os.Build
import android.provider.MediaStore
import java.time.Instant

/**
 * Reads a MediaStore or photo picker row; the file is never opened. MediaStore
 * URIs on API 30+ ask for the columns below only; picker URIs and older APIs
 * use a null projection because they reject columns they lack, and the reader
 * reads only the columns the row has.
 */
internal object LibraryAssetReader {
  /** Authority of the URIs the picker's `ACTION_OPEN_DOCUMENT` fallback returns; no SDK constant exists. */
  private const val MEDIA_DOCUMENTS_AUTHORITY = "com.android.providers.media.documents"
  private const val ORIENTATION_RIGHT = 90L
  private const val ORIENTATION_LEFT = 270L
  private const val FAVORITE = 1L

  /** Every column [read] uses; all exist in MediaStore's files table from API 30. */
  private val MEDIA_STORE_COLUMNS = arrayOf(
    MediaStore.MediaColumns.MIME_TYPE,
    MediaStore.MediaColumns.ORIENTATION,
    MediaStore.MediaColumns.WIDTH,
    MediaStore.MediaColumns.HEIGHT,
    MediaStore.MediaColumns.DISPLAY_NAME,
    MediaStore.MediaColumns.SIZE,
    MediaStore.MediaColumns.DURATION,
    MediaStore.MediaColumns.DATE_TAKEN,
    MediaStore.MediaColumns.DATE_MODIFIED,
    MediaStore.MediaColumns.IS_FAVORITE,
  )

  fun read(id: String, context: Context): LibraryAssetInfo? {
    val uri = mediaUri(Uri.parse(id), context)
    val cursor = try {
      context.contentResolver.query(uri, projection(uri), null, null, null)
    } catch (error: SecurityException) {
      throw MediaMetaException.permission("no access to $uri; grant READ_MEDIA_* or use a photo picker URI", error)
    } catch (error: IllegalArgumentException) {
      // Not a table MediaStore has, such as a misspelled path.
      throw MediaMetaException.invalidUri("MediaStore does not know $uri", error)
    } ?: throw MediaMetaException.unreadable("the media library did not answer for $uri")
    cursor.use {
      if (!it.moveToFirst()) return missingRow(uri, context)
      val mimeType = it.optionalString(MediaStore.MediaColumns.MIME_TYPE)
      val orientation = it.optionalLong(MediaStore.MediaColumns.ORIENTATION) ?: 0
      // MediaStore stores pre-rotation dimensions; swap them to display size.
      val storedWidth = it.optionalLong(MediaStore.MediaColumns.WIDTH)?.takeIf { w -> w > 0 }?.toDouble()
      val storedHeight = it.optionalLong(MediaStore.MediaColumns.HEIGHT)?.takeIf { h -> h > 0 }?.toDouble()
      val sideways = orientation == ORIENTATION_RIGHT || orientation == ORIENTATION_LEFT
      return LibraryAssetInfo(
        id = id,
        kind = MediaKind.fromMime(mimeType),
        name = it.optionalString(MediaStore.MediaColumns.DISPLAY_NAME),
        mimeType = mimeType,
        byteCount = it.optionalLong(MediaStore.MediaColumns.SIZE)?.toDouble(),
        displayWidth = if (sideways) storedHeight else storedWidth,
        displayHeight = if (sideways) storedWidth else storedHeight,
        durationMs = (
          it.optionalLong(MediaStore.MediaColumns.DURATION)
            ?: it.optionalLong(MediaStore.PickerMediaColumns.DURATION_MILLIS)
          )?.takeIf { duration -> duration > 0 }?.toDouble(),
        capturedAt = it.optionalLong(MediaStore.MediaColumns.DATE_TAKEN)?.let(Instant::ofEpochMilli),
        modifiedAt = it.optionalLong(MediaStore.MediaColumns.DATE_MODIFIED)?.let(Instant::ofEpochSecond),
        location = null,
        isFavorite = it.optionalLong(MediaStore.MediaColumns.IS_FAVORITE)?.let { value -> value == FAVORITE },
      )
    }
  }

  private fun projection(uri: Uri): Array<String>? {
    val isMediaStoreRow = uri.authority == MediaStore.AUTHORITY && !uri.isPhotoPicker
    return if (isMediaStoreRow && Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) MEDIA_STORE_COLUMNS else null
  }

  /** Accepts MediaStore and picker URIs, and maps a media document URI to its MediaStore row. */
  private fun mediaUri(uri: Uri, context: Context): Uri {
    if (uri.scheme != ContentResolver.SCHEME_CONTENT) {
      throw MediaMetaException.invalidUri("expected a MediaStore or photo picker content:// URI")
    }
    return when (uri.authority) {
      MediaStore.AUTHORITY -> uri
      MEDIA_DOCUMENTS_AUTHORITY ->
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
          // ponytail: the document row has name, size and type but no dimensions; use it if mapping fails.
          runCatching { MediaStore.getMediaUri(context, uri) }.getOrNull() ?: uri
        } else {
          uri
        }
      else -> throw MediaMetaException.invalidUri("expected a MediaStore or photo picker content:// URI")
    }
  }

  private fun missingRow(uri: Uri, context: Context): LibraryAssetInfo? {
    if (context.mayHideMediaRow(uri)) {
      throw MediaMetaException.permission("no access to $uri; grant READ_MEDIA_* or use a photo picker URI")
    }
    return null
  }
}
