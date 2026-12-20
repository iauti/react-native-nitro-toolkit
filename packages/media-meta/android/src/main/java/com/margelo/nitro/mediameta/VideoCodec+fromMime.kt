package com.margelo.nitro.mediameta

import android.media.MediaCodecInfo.CodecProfileLevel
import android.media.MediaFormat

/** Dolby Vision profiles 1 and 9 carry an AVC base layer, profile 10 an AV1 one; the rest are HEVC. */
private val DOLBY_VISION_AVC_PROFILES = setOf(
  CodecProfileLevel.DolbyVisionProfileDvavPer,
  CodecProfileLevel.DolbyVisionProfileDvavPen,
  CodecProfileLevel.DolbyVisionProfileDvavSe,
)

internal fun VideoCodec.Companion.fromMime(mime: String, profile: Int?): VideoCodec = when (mime.lowercase()) {
  MediaFormat.MIMETYPE_VIDEO_AVC -> VideoCodec.H264
  MediaFormat.MIMETYPE_VIDEO_HEVC -> VideoCodec.HEVC
  MediaFormat.MIMETYPE_VIDEO_DOLBY_VISION -> when (profile) {
    in DOLBY_VISION_AVC_PROFILES -> VideoCodec.H264
    CodecProfileLevel.DolbyVisionProfileDvav110 -> VideoCodec.AV1
    else -> VideoCodec.HEVC
  }
  MediaFormat.MIMETYPE_VIDEO_AV1 -> VideoCodec.AV1
  MediaFormat.MIMETYPE_VIDEO_VP8 -> VideoCodec.VP8
  MediaFormat.MIMETYPE_VIDEO_VP9 -> VideoCodec.VP9
  MediaFormat.MIMETYPE_VIDEO_MPEG4 -> VideoCodec.MPEG4
  MediaFormat.MIMETYPE_VIDEO_H263 -> VideoCodec.H263
  else -> VideoCodec.OTHER
}
