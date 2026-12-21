#pragma once

#include <cstdint>
#include <optional>
#include <string>

namespace margelo::nitro::mediameta::isobmff {

/// The first video track of a container, as stored in its sample description.
struct VideoTrack {
  double width = 0;
  double height = 0;
  double rotationDegrees = 0;
  /// Samples over their summed decode durations (`stts`, `trun`), as ffprobe's `avg_frame_rate`.
  std::optional<double> frameRate;
  /// Sample-entry code, such as `avc1` or `hvc1`.
  std::string codecTag;
};

/// The first audio track of a container, as stored in its sample description.
struct AudioTrack {
  std::optional<double> sampleRate;
  std::optional<double> channelCount;
  /// Sample-entry code, such as `mp4a` or `lpcm`.
  std::string codecTag;
  /// MPEG-4 `objectTypeIndication` from `esds`, which tells AAC from MP3 inside `mp4a`.
  std::optional<uint8_t> objectType;
};

/// Decimal degrees from an ISO 6709 string.
struct Location {
  double latitude = 0;
  double longitude = 0;
  std::optional<double> altitude;
};

/// What the `moov` box of an MP4, MOV, M4A or 3GP file says, read without the platform media frameworks.
struct ContainerHeader {
  double durationMs = 0;
  std::optional<double> bitRate;
  /// Milliseconds since 1970-01-01 UTC; placeholder dates (before 1971) are left out.
  std::optional<double> capturedAtMs;
  /// From the ISO 6709 tag, such as `+37.3349-122.0090+010.000/`.
  std::optional<Location> location;
  std::optional<VideoTrack> video;
  std::optional<AudioTrack> audio;
  std::optional<std::string> title;
  std::optional<std::string> artist;
  std::optional<std::string> album;
  std::optional<std::string> make;
  std::optional<std::string> model;
  std::optional<std::string> software;
};

/**
 * Reads the header of the ISO base media file (MP4, MOV, M4A, 3GP) open at `fd`.
 *
 * Reads the top-level box headers and the whole `moov` box with `pread`, so the
 * descriptor's offset is not used or changed. A fragmented file also has each
 * `moof` box read, for the sample counts and durations; `mdat` is never read.
 * Returns `std::nullopt` for anything it does not fully understand: other
 * containers, HEIC/AVIF images, no audio or video track, or a damaged header.
 * Callers then use the platform reader. Sets `*truncatedMoov` when the file is
 * cut off inside its `moov` box, which no reader can use. Never throws.
 */
std::optional<ContainerHeader> readHeader(int fd, bool* truncatedMoov = nullptr) noexcept;

} // namespace margelo::nitro::mediameta::isobmff
