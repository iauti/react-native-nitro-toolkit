package com.margelo.nitro.mediameta

import androidx.annotation.Keep
import com.facebook.proguard.annotations.DoNotStrip

/** The shared C++ MP4/MOV/M4A/3GP header reader; registered by `cpp-adapter.cpp`. */
@DoNotStrip
@Keep
internal object ContainerReader {
  /**
   * Reads the `moov` box of the file open at [fd] without MediaMetadataRetriever or
   * MediaExtractor. Only the metadata fields are set. Returns `null` when the reader
   * does not understand the file, such as a pipe from a provider. Throws
   * `java.io.EOFException` when the file ends inside its `moov` box.
   */
  @JvmStatic
  @DoNotStrip
  @Keep
  external fun read(fd: Int): MediaInfo?

  /** Throws [EOFException] when the file ends inside its `moov` box. */
  fun read(source: MediaSource): MediaDetails? {
    val info = source.open().use { read(it.fd) } ?: return null
    return MediaDetails(
      kind = info.kind,
      capturedAt = info.capturedAt,
      location = info.location,
      durationMs = info.durationMs,
      bitRate = info.bitRate,
      video = info.video,
      audio = info.audio,
      tags = info.tags,
    )
  }
}
