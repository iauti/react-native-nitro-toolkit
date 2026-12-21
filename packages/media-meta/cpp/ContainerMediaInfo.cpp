#include "ContainerMediaInfo.hpp"

#include "AudioCodec.hpp"
#include "AudioTrackInfo.hpp"
#include "GeoLocation.hpp"
#include "ImageInfo.hpp"
#include "IsoBmffReader.hpp"
#include "MediaKind.hpp"
#include "MediaTags.hpp"
#include "VideoCodec.hpp"
#include "VideoTrackInfo.hpp"

#include <chrono>
#include <string_view>
#include <unordered_map>

namespace margelo::nitro::mediameta {

namespace {

/// ISO BMFF / QuickTime video sample-entry codes. Dolby Vision `dvav`/`dva1` carry
/// an AVC base layer, `dvh1`/`dvhe` HEVC and `dav1` AV1.
VideoCodec videoCodec(const std::string& tag) {
  static const std::unordered_map<std::string_view, VideoCodec> kCodes = {
      {"avc1", VideoCodec::H264},   {"avc3", VideoCodec::H264},   {"dvav", VideoCodec::H264},
      {"dva1", VideoCodec::H264},   {"hvc1", VideoCodec::HEVC},   {"hev1", VideoCodec::HEVC},
      {"dvh1", VideoCodec::HEVC},   {"dvhe", VideoCodec::HEVC},   {"av01", VideoCodec::AV1},
      {"dav1", VideoCodec::AV1},    {"vp08", VideoCodec::VP8},    {"vp09", VideoCodec::VP9},
      {"apch", VideoCodec::PRORES}, {"apcn", VideoCodec::PRORES}, {"apcs", VideoCodec::PRORES},
      {"apco", VideoCodec::PRORES}, {"ap4h", VideoCodec::PRORES}, {"ap4x", VideoCodec::PRORES},
      {"aprn", VideoCodec::PRORES}, {"aprh", VideoCodec::PRORES}, {"mp4v", VideoCodec::MPEG4},
      {"s263", VideoCodec::H263},   {"h263", VideoCodec::H263},
  };
  const auto found = kCodes.find(tag);
  return found == kCodes.end() ? VideoCodec::OTHER : found->second;
}

/// MPEG-4 `objectTypeIndication` values inside an `mp4a` entry (mp4ra.org registry).
constexpr uint8_t kMpeg4Audio = 0x40; // AAC and its profiles
constexpr uint8_t kMpeg2AacMain = 0x66;
constexpr uint8_t kMpeg2AacLc = 0x67;
constexpr uint8_t kMpeg2AacSsr = 0x68;
constexpr uint8_t kMpeg2Audio = 0x69; // MP3 at the lower MPEG-2 rates
constexpr uint8_t kMpeg1Audio = 0x6B; // MP3
constexpr uint8_t kAc3 = 0xA5;
constexpr uint8_t kEac3 = 0xA6;
constexpr uint8_t kOpus = 0xAD;

AudioCodec mp4aCodec(std::optional<uint8_t> objectType) {
  switch (objectType.value_or(kMpeg4Audio)) {
    case kMpeg4Audio:
    case kMpeg2AacMain:
    case kMpeg2AacLc:
    case kMpeg2AacSsr: return AudioCodec::AAC;
    case kMpeg2Audio:
    case kMpeg1Audio: return AudioCodec::MP3;
    case kAc3: return AudioCodec::AC3;
    case kEac3: return AudioCodec::EAC3;
    case kOpus: return AudioCodec::OPUS;
    default: return AudioCodec::OTHER;
  }
}

/// ISO BMFF / QuickTime audio sample-entry codes.
AudioCodec audioCodec(const std::string& tag, std::optional<uint8_t> objectType) {
  if (tag == "mp4a") return mp4aCodec(objectType);
  static const std::unordered_map<std::string_view, AudioCodec> kCodes = {
      {".mp3", AudioCodec::MP3}, {"Opus", AudioCodec::OPUS}, {"fLaC", AudioCodec::FLAC},
      {"alac", AudioCodec::ALAC}, {"lpcm", AudioCodec::PCM}, {"sowt", AudioCodec::PCM},
      {"twos", AudioCodec::PCM},  {"in24", AudioCodec::PCM}, {"in32", AudioCodec::PCM},
      {"fl32", AudioCodec::PCM},  {"fl64", AudioCodec::PCM}, {"raw ", AudioCodec::PCM},
      {"ipcm", AudioCodec::PCM},  {"fpcm", AudioCodec::PCM}, {"ac-3", AudioCodec::AC3},
      {"ec-3", AudioCodec::EAC3}, {"samr", AudioCodec::AMR}, {"sawb", AudioCodec::AMR},
  };
  const auto found = kCodes.find(tag);
  return found == kCodes.end() ? AudioCodec::OTHER : found->second;
}

std::chrono::system_clock::time_point timePoint(double millisSince1970) {
  return std::chrono::system_clock::time_point(std::chrono::duration_cast<std::chrono::system_clock::duration>(
      std::chrono::duration<double, std::milli>(millisSince1970)));
}

} // namespace

OptionalMediaInfo readContainerMediaInfo(int fd) noexcept {
  bool truncatedMoov = false;
  return readContainerMediaInfo(fd, truncatedMoov);
}

OptionalMediaInfo readContainerMediaInfo(int fd, bool& truncatedMoov) noexcept {
  const auto header = isobmff::readHeader(fd, &truncatedMoov);
  if (!header) return std::nullopt;
  try {
    std::optional<VideoTrackInfo> video;
    if (const auto& track = header->video) {
      video = VideoTrackInfo(track->width, track->height, track->rotationDegrees, track->frameRate,
                             videoCodec(track->codecTag), track->codecTag);
    }
    std::optional<AudioTrackInfo> audio;
    if (const auto& track = header->audio) {
      audio = AudioTrackInfo(track->sampleRate, track->channelCount, audioCodec(track->codecTag, track->objectType),
                             track->codecTag);
    }
    std::optional<GeoLocation> location;
    if (const auto& place = header->location) location = GeoLocation(place->latitude, place->longitude, place->altitude);
    std::optional<std::chrono::system_clock::time_point> capturedAt;
    if (header->capturedAtMs) capturedAt = timePoint(*header->capturedAtMs);

    return MediaInfo(/* uri */ "", /* name */ std::nullopt, /* mimeType */ std::nullopt, /* byteCount */ std::nullopt,
                     /* modifiedAt */ std::nullopt, video ? MediaKind::VIDEO : MediaKind::AUDIO, capturedAt, location,
                     header->durationMs, header->bitRate, /* image */ std::nullopt, video, audio,
                     MediaTags(header->title, header->artist, header->album, header->make, header->model,
                               header->software));
  } catch (...) {
    return std::nullopt;
  }
}

} // namespace margelo::nitro::mediameta
