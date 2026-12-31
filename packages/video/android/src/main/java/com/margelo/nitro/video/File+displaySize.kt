package com.margelo.nitro.video

import android.media.MediaMetadataRetriever
import androidx.media3.common.util.Size
import java.io.File

/**
 * The width and height of the video as it displays, read from the written file. The encoder
 * can change the requested size, and a portrait video is stored landscape with a rotation.
 */
internal fun File.displaySize(): Size? {
  val retriever = MediaMetadataRetriever()
  return try {
    retriever.setDataSource(path)
    val width = retriever.extractMetadata(MediaMetadataRetriever.METADATA_KEY_VIDEO_WIDTH)?.toIntOrNull() ?: return null
    val height = retriever.extractMetadata(MediaMetadataRetriever.METADATA_KEY_VIDEO_HEIGHT)?.toIntOrNull() ?: return null
    val rotation = retriever.extractMetadata(MediaMetadataRetriever.METADATA_KEY_VIDEO_ROTATION)?.toIntOrNull() ?: 0
    if (rotation % 180 != 0) Size(height, width) else Size(width, height)
  } catch (_: RuntimeException) {
    null
  } finally {
    retriever.release()
  }
}
