package com.margelo.nitro.mediameta

import android.Manifest
import android.content.ContentResolver
import android.content.Context
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.os.CancellationSignal
import android.os.ParcelFileDescriptor
import android.provider.DocumentsContract
import android.provider.MediaStore
import android.provider.OpenableColumns
import android.system.ErrnoException
import android.system.Os
import android.system.OsConstants
import java.io.File
import java.io.FileNotFoundException
import java.time.Instant

/** A `file://` path or `content://` URI that metadata is read from. */
internal class MediaSource private constructor(
  private val context: Context,
  private val uri: Uri,
  private val file: File?,
) {
  private val resolver: ContentResolver = context.contentResolver

  fun attributes(): SourceAttributes = if (file != null) fileAttributes(file) else contentAttributes()

  /**
   * Opens a fresh read-only descriptor; each reader gets its own so offsets never clash.
   * ponytail: an unknown type can open the source up to four times (bounds, EXIF,
   * retriever, extractor); share one descriptor if a slow provider makes that costly.
   */
  fun open(): ParcelFileDescriptor = try {
    if (file != null) {
      ParcelFileDescriptor.open(file, ParcelFileDescriptor.MODE_READ_ONLY)
    } else {
      openContent()
    }
  } catch (error: FileNotFoundException) {
    // The platform reports EACCES as FileNotFoundException too; only the message tells them apart.
    val denied = error.message?.contains(ACCESS_DENIED) == true || context.mayHideMediaRow(uri)
    throw if (denied) {
      MediaMetaException.permission("no read access to $uri", error)
    } else {
      MediaMetaException.notFound(uri.toString(), error)
    }
  } catch (error: SecurityException) {
    throw MediaMetaException.permission("no read access to $uri", error)
  }

  private fun openContent(): ParcelFileDescriptor = ProviderDeadline.run(uri) { signal ->
    openOriginal(signal)
      ?: resolver.openFileDescriptor(uri, READ_ONLY_MODE, signal)
      ?: throw MediaMetaException.unreadable("provider returned no descriptor for $uri")
  }

  private fun openOriginal(signal: CancellationSignal): ParcelFileDescriptor? {
    originalUri()?.let { original ->
      try {
        return resolver.openFileDescriptor(original, READ_ONLY_MODE, signal)
      } catch (_: SecurityException) {
        // Use the redacted copy.
      } catch (_: UnsupportedOperationException) {
        // Use the redacted copy.
      }
    }
    return null
  }

  /**
   * MediaStore strips GPS from EXIF unless the app holds ACCESS_MEDIA_LOCATION
   * and asks for the original. Photo picker URIs do not support it.
   */
  private fun originalUri(): Uri? {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) return null
    if (uri.authority != MediaStore.AUTHORITY || uri.isPhotoPicker) return null
    val granted = context.checkSelfPermission(Manifest.permission.ACCESS_MEDIA_LOCATION) ==
      PackageManager.PERMISSION_GRANTED
    return if (granted) MediaStore.setRequireOriginal(uri) else null
  }

  private fun fileAttributes(file: File): SourceAttributes {
    val stat = try {
      Os.stat(file.path)
    } catch (error: ErrnoException) {
      throw when (error.errno) {
        OsConstants.ENOENT, OsConstants.ENOTDIR -> MediaMetaException.notFound(file.path, error)
        OsConstants.EACCES, OsConstants.EPERM -> MediaMetaException.permission("no read access to ${file.path}", error)
        else -> MediaMetaException.unreadable("no attributes for ${file.path}", error)
      }
    }
    if (!OsConstants.S_ISREG(stat.st_mode)) throw MediaMetaException.unreadable("not a regular file: ${file.path}")
    if (!file.canRead()) throw MediaMetaException.permission("no read access to ${file.path}")
    return SourceAttributes(
      name = file.name,
      byteCount = stat.st_size,
      // `lastModified()` returns 0 when the time cannot be read.
      modifiedAt = file.lastModified().takeIf { it > 0 }?.let(Instant::ofEpochMilli),
      mimeType = mimeTypeFromFileName(file.name),
    )
  }

  private fun contentAttributes(): SourceAttributes {
    val cursor = try {
      ProviderDeadline.run(uri) { signal -> resolver.query(uri, null, null, null, null, signal) }
    } catch (error: SecurityException) {
      throw MediaMetaException.permission("no read access to $uri", error)
    } catch (error: IllegalArgumentException) {
      throw MediaMetaException.notFound(uri.toString(), error)
    }
    cursor?.use {
      if (!it.moveToFirst()) {
        throw if (context.mayHideMediaRow(uri)) {
          MediaMetaException.permission("no read access to $uri")
        } else {
          MediaMetaException.notFound(uri.toString())
        }
      }
      val name = it.optionalString(OpenableColumns.DISPLAY_NAME)
      val modifiedAt = it.optionalLong(DocumentsContract.Document.COLUMN_LAST_MODIFIED)?.let(Instant::ofEpochMilli)
        ?: it.optionalLong(MediaStore.MediaColumns.DATE_MODIFIED)?.let(Instant::ofEpochSecond)
      return SourceAttributes(
        name = name,
        byteCount = it.optionalLong(OpenableColumns.SIZE),
        modifiedAt = modifiedAt,
        mimeType = resolver.getType(uri) ?: name?.let(::mimeTypeFromFileName),
      )
    }
    // ponytail: provider without a metadata row; the readers still try the bytes.
    return SourceAttributes(name = uri.lastPathSegment, byteCount = null, modifiedAt = null, mimeType = resolver.getType(uri))
  }

  companion object {
    private const val READ_ONLY_MODE = "r"
    private const val ACCESS_DENIED = "EACCES"

    fun parse(value: String, context: Context): MediaSource {
      if (value.startsWith("/")) return MediaSource(context, Uri.fromFile(File(value)), File(value))
      val uri = Uri.parse(value)
      return when (uri.scheme) {
        ContentResolver.SCHEME_FILE -> {
          val path = uri.path ?: throw MediaMetaException.invalidUri("file URI has no path: $value")
          MediaSource(context, uri, File(path))
        }
        ContentResolver.SCHEME_CONTENT -> MediaSource(context, uri, null)
        else -> throw MediaMetaException.invalidUri("only file://, content:// and absolute paths are accepted")
      }
    }
  }
}
