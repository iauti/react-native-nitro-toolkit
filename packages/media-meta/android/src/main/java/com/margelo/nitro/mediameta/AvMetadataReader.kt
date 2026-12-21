package com.margelo.nitro.mediameta

import android.media.MediaExtractor
import android.media.MediaFormat
import android.media.MediaMetadataRetriever
import android.os.Build

/**
 * Reads an audio/video container header. MediaMetadataRetriever gives the
 * container facts and tags, MediaExtractor the per-track codec facts; neither
 * decodes samples. The platform names codecs by MIME type, not by code, so `codecTag` stays empty.
 */
internal object AvMetadataReader {
  /** How MediaMetadataRetriever spells a true flag such as `METADATA_KEY_HAS_VIDEO`. */
  private const val RETRIEVER_TRUE = "yes"
  private const val MILLIS_PER_SECOND = 1000
  private val FLAC_CONTAINER_TYPES = setOf(MediaFormat.MIMETYPE_AUDIO_FLAC, "audio/x-flac")

  fun read(source: MediaSource): MediaDetails {
    val retriever = MediaMetadataRetriever()
    try {
      source.open().use { retriever.setDataSource(it.fileDescriptor) }
      val tracks = readTracks(source)
      val hasVideo = retriever.nonBlankMetadata(MediaMetadataRetriever.METADATA_KEY_HAS_VIDEO) == RETRIEVER_TRUE
      val hasAudio = retriever.nonBlankMetadata(MediaMetadataRetriever.METADATA_KEY_HAS_AUDIO) == RETRIEVER_TRUE
      val durationMs = retriever.nonBlankMetadata(MediaMetadataRetriever.METADATA_KEY_DURATION)?.toDoubleOrNull()
      return MediaDetails(
        kind = when {
          hasVideo -> MediaKind.VIDEO
          hasAudio -> MediaKind.AUDIO
          else -> MediaKind.UNKNOWN
        },
        durationMs = durationMs,
        bitRate = retriever.nonBlankMetadata(MediaMetadataRetriever.METADATA_KEY_BITRATE)?.toDoubleOrNull(),
        capturedAt = retriever.nonBlankMetadata(MediaMetadataRetriever.METADATA_KEY_DATE)?.let(MetadataDates::parseRetriever),
        location = retriever.nonBlankMetadata(MediaMetadataRetriever.METADATA_KEY_LOCATION)?.let(GeoLocation::fromIso6709),
        video = if (hasVideo) videoInfo(retriever, tracks.video, durationMs) else null,
        audio = if (hasAudio) {
          audioInfo(tracks.audio, retriever.nonBlankMetadata(MediaMetadataRetriever.METADATA_KEY_MIMETYPE))
        } else {
          null
        },
        tags = MediaTags(
          title = retriever.nonBlankMetadata(MediaMetadataRetriever.METADATA_KEY_TITLE),
          artist = retriever.nonBlankMetadata(MediaMetadataRetriever.METADATA_KEY_ARTIST),
          album = retriever.nonBlankMetadata(MediaMetadataRetriever.METADATA_KEY_ALBUM),
          make = null,
          model = null,
          software = null,
        ),
      )
    } catch (error: MediaMetaException) {
      throw error
    } catch (error: RuntimeException) {
      throw MediaMetaException.unreadable("container could not be parsed", error)
    } finally {
      retriever.release()
    }
  }

  private fun readTracks(source: MediaSource): TrackFormats {
    val extractor = MediaExtractor()
    try {
      source.open().use { extractor.setDataSource(it.fileDescriptor) }
      var video: MediaFormat? = null
      var audio: MediaFormat? = null
      for (index in 0 until extractor.trackCount) {
        val format = extractor.getTrackFormat(index)
        when (MediaKind.fromMime(format.getString(MediaFormat.KEY_MIME))) {
          MediaKind.VIDEO -> if (video == null) video = format
          MediaKind.AUDIO -> if (audio == null) audio = format
          else -> Unit
        }
      }
      return TrackFormats(video, audio)
    } catch (_: Exception) {
      // ponytail: codec facts are a bonus; the retriever's container facts still stand.
      return TrackFormats(null, null)
    } finally {
      extractor.release()
    }
  }

  /** `null` when neither reader knows the size: a zero size would look like a real one. */
  private fun videoInfo(retriever: MediaMetadataRetriever, format: MediaFormat?, durationMs: Double?): VideoTrackInfo? {
    val width = retriever.nonBlankMetadata(MediaMetadataRetriever.METADATA_KEY_VIDEO_WIDTH)?.toDoubleOrNull()
      ?: format?.numberOrNull(MediaFormat.KEY_WIDTH) ?: return null
    val height = retriever.nonBlankMetadata(MediaMetadataRetriever.METADATA_KEY_VIDEO_HEIGHT)?.toDoubleOrNull()
      ?: format?.numberOrNull(MediaFormat.KEY_HEIGHT) ?: return null
    val mime = format?.getString(MediaFormat.KEY_MIME)
    return VideoTrackInfo(
      width = width,
      height = height,
      rotationDegrees = retriever.nonBlankMetadata(MediaMetadataRetriever.METADATA_KEY_VIDEO_ROTATION)?.toDoubleOrNull() ?: 0.0,
      frameRate = format?.numberOrNull(MediaFormat.KEY_FRAME_RATE) ?: frameRateFromCount(retriever, durationMs),
      codec = mime?.let { VideoCodec.fromMime(it, format.integerOrNull(MediaFormat.KEY_PROFILE)) } ?: VideoCodec.OTHER,
      codecTag = null,
    )
  }

  /**
   * The platform's FLAC extractor decodes while it extracts, so the track says `audio/raw`;
   * the container type ([containerMime]) then tells FLAC from PCM.
   */
  private fun audioInfo(format: MediaFormat?, containerMime: String?): AudioTrackInfo {
    val mime = format?.getString(MediaFormat.KEY_MIME)
    val isFlacFile = containerMime?.lowercase() in FLAC_CONTAINER_TYPES
    return AudioTrackInfo(
      sampleRate = format?.numberOrNull(MediaFormat.KEY_SAMPLE_RATE),
      channelCount = format?.numberOrNull(MediaFormat.KEY_CHANNEL_COUNT),
      codec = when {
        mime == MediaFormat.MIMETYPE_AUDIO_RAW && isFlacFile -> AudioCodec.FLAC
        else -> mime?.let(AudioCodec::fromMime) ?: AudioCodec.OTHER
      },
      codecTag = null,
    )
  }

  private fun frameRateFromCount(retriever: MediaMetadataRetriever, durationMs: Double?): Double? {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.P || durationMs == null || durationMs <= 0) return null
    val frames = retriever.nonBlankMetadata(MediaMetadataRetriever.METADATA_KEY_VIDEO_FRAME_COUNT)?.toDoubleOrNull()
    return frames?.let { it * MILLIS_PER_SECOND / durationMs }
  }
}
