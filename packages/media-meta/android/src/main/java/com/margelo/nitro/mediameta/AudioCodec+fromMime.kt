package com.margelo.nitro.mediameta

import android.media.MediaFormat

/** MediaExtractor's MIME type for Apple Lossless; MediaFormat has no constant for it. */
private const val MIMETYPE_AUDIO_ALAC = "audio/alac"

internal fun AudioCodec.Companion.fromMime(mime: String): AudioCodec = when (mime.lowercase()) {
  MediaFormat.MIMETYPE_AUDIO_AAC -> AudioCodec.AAC
  MediaFormat.MIMETYPE_AUDIO_MPEG -> AudioCodec.MP3
  MediaFormat.MIMETYPE_AUDIO_OPUS -> AudioCodec.OPUS
  MediaFormat.MIMETYPE_AUDIO_VORBIS -> AudioCodec.VORBIS
  MediaFormat.MIMETYPE_AUDIO_FLAC -> AudioCodec.FLAC
  MIMETYPE_AUDIO_ALAC -> AudioCodec.ALAC
  MediaFormat.MIMETYPE_AUDIO_RAW -> AudioCodec.PCM
  MediaFormat.MIMETYPE_AUDIO_AC3 -> AudioCodec.AC3
  MediaFormat.MIMETYPE_AUDIO_EAC3, MediaFormat.MIMETYPE_AUDIO_EAC3_JOC -> AudioCodec.EAC3
  MediaFormat.MIMETYPE_AUDIO_AMR_NB, MediaFormat.MIMETYPE_AUDIO_AMR_WB -> AudioCodec.AMR
  else -> AudioCodec.OTHER
}
