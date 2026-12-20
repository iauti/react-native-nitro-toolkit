package com.margelo.nitro.mediameta

/**
 * Picks the reader from the MIME type. Audio, video and unknown types try the C++
 * MP4/MOV reader first; then unknown types try the image reader, then the A/V reader.
 */
internal fun MediaDetails.Companion.read(source: MediaSource, mimeType: String?): MediaDetails =
  when (MediaKind.fromMime(mimeType)) {
    MediaKind.IMAGE -> ImageMetadataReader.read(source) ?: MediaDetails()
    MediaKind.VIDEO, MediaKind.AUDIO -> ContainerReader.read(source) ?: AvMetadataReader.read(source)
    MediaKind.UNKNOWN -> ContainerReader.read(source)
      ?: ImageMetadataReader.read(source)
      ?: try {
        AvMetadataReader.read(source)
      } catch (_: MediaMetaException) {
        MediaDetails()
      }
  }
