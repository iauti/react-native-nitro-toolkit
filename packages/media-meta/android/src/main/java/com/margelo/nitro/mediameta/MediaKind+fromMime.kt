package com.margelo.nitro.mediameta

private const val IMAGE_PREFIX = "image/"
private const val VIDEO_PREFIX = "video/"
private const val AUDIO_PREFIX = "audio/"

internal fun MediaKind.Companion.fromMime(mime: String?): MediaKind = when {
  mime == null -> MediaKind.UNKNOWN
  mime.startsWith(IMAGE_PREFIX) -> MediaKind.IMAGE
  mime.startsWith(VIDEO_PREFIX) -> MediaKind.VIDEO
  mime.startsWith(AUDIO_PREFIX) -> MediaKind.AUDIO
  else -> MediaKind.UNKNOWN
}
