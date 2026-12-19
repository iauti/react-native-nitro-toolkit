package com.margelo.nitro.mediameta

import android.content.Context
import android.net.Uri
import androidx.annotation.Keep
import com.facebook.proguard.annotations.DoNotStrip
import com.margelo.nitro.NitroModules
import com.margelo.nitro.core.Promise
import java.util.concurrent.Executors

/** Created from C++ by name, so R8 sees no Kotlin reference to it. */
@DoNotStrip
@Keep
class HybridMediaInspector : HybridMediaInspectorSpec() {
  override fun inspect(uri: String): Promise<MediaInfo> = Promise.onExecutor(executorFor(uri)) {
    val source = MediaSource.parse(uri, requireContext())
    val attributes = source.attributes()
    val details = MediaDetails.read(source, attributes.mimeType)
    MediaInfo(
      uri = uri,
      name = attributes.name,
      mimeType = attributes.mimeType,
      byteCount = attributes.byteCount?.toDouble(),
      modifiedAt = attributes.modifiedAt,
      kind = details.kind,
      capturedAt = details.capturedAt,
      location = details.location,
      durationMs = details.durationMs,
      bitRate = details.bitRate,
      image = details.image,
      video = details.video,
      audio = details.audio,
      tags = details.tags,
    )
  }

  override fun inspectLibraryAsset(id: String): Promise<LibraryAssetInfo?> = Promise.onExecutor(libraryExecutor) {
    LibraryAssetReader.read(id, requireContext())
  }

  private fun executorFor(uri: String) = if (Uri.parse(uri).mayBlock) providerExecutor else fileExecutor

  private fun requireContext(): Context = NitroModules.applicationContext
    ?: throw MediaMetaException.unavailable("React application context is not ready")

  private companion object {
    // ponytail: fixed pools bound threads and open descriptors for `Promise.all` over a gallery;
    // raise the number if a batch is I/O-bound on fast storage.
    const val MAX_CONCURRENT_READS = 4
    const val MAX_CONCURRENT_LIBRARY_READS = 2

    /** Separate pools, so providers that do not answer cannot block local files or library rows. */
    val fileExecutor = Executors.newFixedThreadPool(MAX_CONCURRENT_READS)
    val providerExecutor = Executors.newFixedThreadPool(MAX_CONCURRENT_READS)
    val libraryExecutor = Executors.newFixedThreadPool(MAX_CONCURRENT_LIBRARY_READS)
  }
}
