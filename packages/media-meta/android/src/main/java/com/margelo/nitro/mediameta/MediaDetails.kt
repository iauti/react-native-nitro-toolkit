package com.margelo.nitro.mediameta

import java.time.Instant

/** What a header reader found; combined with [SourceAttributes] into a [MediaInfo]. */
internal data class MediaDetails(
  val kind: MediaKind = MediaKind.UNKNOWN,
  val capturedAt: Instant? = null,
  val location: GeoLocation? = null,
  val durationMs: Double? = null,
  val bitRate: Double? = null,
  val image: ImageInfo? = null,
  val video: VideoTrackInfo? = null,
  val audio: AudioTrackInfo? = null,
  val tags: MediaTags = MediaTags(null, null, null, null, null, null),
) {
  companion object
}
