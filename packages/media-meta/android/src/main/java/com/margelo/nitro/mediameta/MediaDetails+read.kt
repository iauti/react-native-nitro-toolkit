package com.margelo.nitro.mediameta

import java.io.EOFException

/**
 * Picks the reader from the MIME type. Audio, video and unknown types try the C++
 * MP4/MOV reader first; then unknown types try the image reader, then the A/V reader.
 */
internal fun MediaDetails.Companion.read(source: MediaSource, mimeType: String?): MediaDetails {
  // A file cut off inside its `moov` box is treated as AVFoundation treats it on iOS. MediaMetadataRetriever
  // would report what it parsed before the cut.
  return when (MediaKind.fromMime(mimeType)) {
    MediaKind.IMAGE -> ImageMetadataReader.read(source) ?: MediaDetails()
    MediaKind.VIDEO, MediaKind.AUDIO -> try {
      ContainerReader.read(source)
    } catch (error: EOFException) {
      throw MediaMetaException.unreadable("the file is truncated: ${error.message}", error)
    } ?: AvMetadataReader.read(source)
    MediaKind.UNKNOWN -> try {
      ContainerReader.read(source)
    } catch (_: EOFException) {
      return MediaDetails()
    } ?: ImageMetadataReader.read(source)
      ?: try {
        AvMetadataReader.read(source)
      } catch (_: MediaMetaException) {
        MediaDetails()
      }
  }
}
