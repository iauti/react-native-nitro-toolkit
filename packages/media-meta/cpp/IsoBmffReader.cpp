#include "IsoBmffReader.hpp"

#include "MetadataText.hpp"

#include <algorithm>
#include <bit>
#include <cerrno>
#include <cmath>
#include <cstring>
#include <iterator>
#include <numbers>
#include <sys/stat.h>
#include <unistd.h>
#include <vector>

namespace margelo::nitro::mediameta::isobmff {

namespace {

constexpr uint32_t fourcc(const char (&code)[5]) {
  return (uint32_t(uint8_t(code[0])) << 24) | (uint32_t(uint8_t(code[1])) << 16) |
         (uint32_t(uint8_t(code[2])) << 8) | uint32_t(uint8_t(code[3]));
}

constexpr uint32_t kFtyp = fourcc("ftyp");
constexpr uint32_t kMoov = fourcc("moov");
constexpr uint32_t kMvhd = fourcc("mvhd");
constexpr uint32_t kMvex = fourcc("mvex");
constexpr uint32_t kTrex = fourcc("trex");
constexpr uint32_t kMoof = fourcc("moof");
constexpr uint32_t kTraf = fourcc("traf");
constexpr uint32_t kTfhd = fourcc("tfhd");
constexpr uint32_t kTrun = fourcc("trun");
constexpr uint32_t kTrak = fourcc("trak");
constexpr uint32_t kTkhd = fourcc("tkhd");
constexpr uint32_t kEdts = fourcc("edts");
constexpr uint32_t kElst = fourcc("elst");
constexpr uint32_t kMdia = fourcc("mdia");
constexpr uint32_t kMdhd = fourcc("mdhd");
constexpr uint32_t kHdlr = fourcc("hdlr");
constexpr uint32_t kMinf = fourcc("minf");
constexpr uint32_t kStbl = fourcc("stbl");
constexpr uint32_t kStsd = fourcc("stsd");
constexpr uint32_t kStts = fourcc("stts");
constexpr uint32_t kStsz = fourcc("stsz");
constexpr uint32_t kStz2 = fourcc("stz2");
constexpr uint32_t kUdta = fourcc("udta");
constexpr uint32_t kMeta = fourcc("meta");
constexpr uint32_t kKeys = fourcc("keys");
constexpr uint32_t kIlst = fourcc("ilst");
constexpr uint32_t kData = fourcc("data");
constexpr uint32_t kLoci = fourcc("loci");
constexpr uint32_t kWave = fourcc("wave");
constexpr uint32_t kEsds = fourcc("esds");
constexpr uint32_t kAlac = fourcc("alac");
constexpr uint32_t kDfLa = fourcc("dfLa");
constexpr uint32_t kSrat = fourcc("srat");
constexpr uint32_t kVide = fourcc("vide");
constexpr uint32_t kSoun = fourcc("soun");
constexpr uint32_t kMdta = fourcc("mdta");

// QuickTime / iTunes text items ('©' is 0xA9).
constexpr uint32_t kTitle = 0xA96E616D;    // ©nam
constexpr uint32_t kArtist = 0xA9415254;   // ©ART
constexpr uint32_t kAlbum = 0xA9616C62;    // ©alb
constexpr uint32_t kMake = 0xA96D616B;     // ©mak
constexpr uint32_t kModel = 0xA96D6F64;    // ©mod
constexpr uint32_t kSoftware = 0xA9737772; // ©swr
constexpr uint32_t kEncoder = 0xA9746F6F;  // ©too
constexpr uint32_t kLocation = 0xA978797A; // ©xyz
constexpr uint32_t kDay = 0xA9646179;      // ©day

/// Top-level boxes a QuickTime file without `ftyp` can start with.
constexpr uint32_t kQuickTimeLeadingBoxes[] = {kMoov, fourcc("mdat"), fourcc("wide"), fourcc("free"),
                                               fourcc("skip"), fourcc("pnot")};
/// `ftyp` brands of still images (HEIF, AVIF): their metadata is not in `moov`.
constexpr uint32_t kImageBrands[] = {fourcc("heic"), fourcc("heix"), fourcc("heim"), fourcc("heis"),
                                     fourcc("mif1"), fourcc("msf1"), fourcc("avif"), fourcc("avis"),
                                     fourcc("hevc"), fourcc("hevx")};

constexpr size_t kBoxHeaderSize = 8;
constexpr size_t kLargeBoxHeaderSize = 16;
constexpr size_t kFullBoxHeaderSize = 4;
constexpr size_t kSampleEntryHeaderSize = 16; // size, format, 6 reserved, data_reference_index
constexpr size_t kVisualSampleEntrySize = 78;
constexpr size_t kAudioSampleEntrySize = 20;
constexpr size_t kAudioSampleEntryV1Extra = 16;
constexpr size_t kAudioSampleEntryV2Extra = 36;
constexpr int kMaxTopLevelBoxes = 4096;
/// ponytail: a fragmented file is a `moof` and an `mdat` per fragment, all scanned; past this the platform reader
/// runs. 65536 boxes is 9 hours of 1-second fragments.
constexpr int kMaxFragmentBoxes = 65536;
/// A `moov` larger than this is not read; the platform reader handles the file.
constexpr uint64_t kMaxMoovBytes = 32ull << 20;
/// Limits on a hostile `moov`: each parsed track or key costs far more memory than its box.
constexpr size_t kMaxTracks = 64;
constexpr size_t kMaxMetadataKeys = 1024;
constexpr double kSecondsFrom1904To1970 = 2082844800.0;
/// Containers without a date store 1904-01-01 or 1970-01-01; anything before 1971 is a placeholder.
constexpr double kEarliestRealDateMs = 365.0 * 24 * 3600 * 1000;
/// 10000-01-01: later values are damage, and the platform date types cannot hold all of them.
constexpr double kLatestRealDateMs = 253402300800000;
constexpr double kMillisPerSecond = 1000.0;
constexpr double kFixed16 = 65536.0;
constexpr int kDataTypeUtf8 = 1;
constexpr uint8_t kEsDescriptorTag = 0x03;
constexpr uint8_t kDecoderConfigTag = 0x04;
constexpr uint8_t kDecoderSpecificInfoTag = 0x05;
constexpr uint32_t kTrackEnabledFlag = 0x000001;
/// QuickTime language codes below this are Macintosh languages; the text is then not UTF-8 by definition.
constexpr uint16_t kFirstIsoLanguageCode = 0x400;
/// The sample entry holds the rate as 16.16 fixed point, so it cannot state a higher one.
constexpr double kMaxEntrySampleRate = 65535;

/// Thrown for a header this reader must not guess about; `readHeader` returns nullopt.
struct Unsupported {};

/// Big-endian reads over a byte range. Check `has` first; it takes 64-bit values because
/// box sizes do, and `size_t` has 32 bits on armeabi-v7a and x86.
struct Bytes {
  const uint8_t* data = nullptr;
  size_t size = 0;

  bool has(uint64_t offset, uint64_t count) const { return offset <= size && count <= size - offset; }
  uint8_t u8(size_t at) const { return data[at]; }
  uint16_t u16(size_t at) const { return uint16_t(data[at] << 8 | data[at + 1]); }
  uint32_t u32(size_t at) const {
    return uint32_t(data[at]) << 24 | uint32_t(data[at + 1]) << 16 | uint32_t(data[at + 2]) << 8 | data[at + 3];
  }
  uint64_t u64(size_t at) const { return uint64_t(u32(at)) << 32 | u32(at + 4); }
  Bytes slice(size_t offset, size_t count) const { return {data + offset, count}; }
};

struct Box {
  uint32_t type;
  Bytes payload;
};

/// Calls `visit` for each child box in `bytes`. Returns false at the first malformed header.
template <typename Visit>
bool forEachBox(Bytes bytes, Visit&& visit) {
  size_t offset = 0;
  while (bytes.has(offset, kBoxHeaderSize)) {
    uint64_t size = bytes.u32(offset);
    uint32_t type = bytes.u32(offset + 4);
    size_t header = kBoxHeaderSize;
    if (size == 1) {
      if (!bytes.has(offset, kLargeBoxHeaderSize)) return false;
      size = bytes.u64(offset + 8);
      header = kLargeBoxHeaderSize;
    } else if (size == 0) {
      size = bytes.size - offset;
    }
    if (size < header || !bytes.has(offset, size)) return false;
    visit(Box{type, bytes.slice(offset + header, size_t(size) - header)});
    offset += size_t(size);
  }
  return true;
}

/// Like `forEachBox` for the boxes that describe tracks: a damaged one must not give a partial result.
template <typename Visit>
void forEachRequiredBox(Bytes bytes, Visit&& visit) {
  if (!forEachBox(bytes, visit)) throw Unsupported{};
}

std::optional<Bytes> findBox(Bytes bytes, uint32_t type) {
  std::optional<Bytes> found;
  forEachBox(bytes, [&](const Box& box) {
    if (!found && box.type == type) found = box.payload;
  });
  return found;
}

std::string trimmedText(Bytes bytes) {
  std::string text(reinterpret_cast<const char*>(bytes.data), bytes.size);
  while (!text.empty() && (text.back() == '\0' || text.back() == ' ')) text.pop_back();
  return text;
}

std::optional<double> realDate(std::optional<double> ms) {
  return ms && *ms > kEarliestRealDateMs && *ms < kLatestRealDateMs ? ms : std::nullopt;
}

struct Track {
  uint32_t id = 0;
  uint32_t handler = 0;
  uint32_t timescale = 0;
  uint64_t duration = 0;
  bool enabled = true;
  double matrixC = 0;
  double matrixD = 1;
  double headerWidth = 0;
  double headerHeight = 0;
  uint32_t format = 0;
  double codedWidth = 0;
  double codedHeight = 0;
  std::optional<double> sampleRate;
  std::optional<double> channelCount;
  std::optional<uint8_t> objectType;
  uint64_t sampleCount = 0;
  uint64_t sampleBytes = 0;
  /// Sums of the decode durations in `stts` and `trun`, in `timescale` units, and the samples they cover.
  uint64_t decodeSamples = 0;
  uint64_t decodeDuration = 0;
  /// How long the track is shown, in movie timescale units: the non-empty edits in `elst`, else `tkhd`.
  uint64_t presentedDuration = 0;
  /// Sample defaults for fragments, from `trex`.
  uint32_t fragmentSampleDuration = 0;
  uint32_t fragmentSampleSize = 0;

  double seconds() const { return timescale > 0 ? double(duration) / timescale : 0; }

  /// Samples over the time they are shown, which ffprobe reports as the stream duration. The decode
  /// durations (`stts`, `trun`) stand in when there is no edit, or when the edit differs from them by more
  /// than two frames: it then shows only part of the samples, as in a trimmed export. `mdhd` is the last
  /// resort: its duration can include the B-frame composition delay, which gives a lower rate.
  std::optional<double> frameRate(uint32_t movieTimescale) const {
    if (decodeSamples == 0 || decodeDuration == 0 || timescale == 0) {
      const double total = seconds();
      return total > 0 && sampleCount > 0 ? std::optional(sampleCount / total) : std::nullopt;
    }
    const double decoded = double(decodeDuration) / timescale;
    const double presented = movieTimescale > 0 ? double(presentedDuration) / movieTimescale : 0;
    const bool trimmed = std::fabs(presented - decoded) * double(decodeSamples) > 2 * decoded;
    return double(decodeSamples) / (presented > 0 && !trimmed ? presented : decoded);
  }
};

/// Text tags from one metadata source; the header merges sources by priority.
struct Tags {
  std::optional<std::string> title, artist, album, make, model, software, location, date;

  void set(uint32_t item, std::string value) {
    if (value.empty()) return;
    switch (item) {
      case kTitle: title = std::move(value); break;
      case kArtist: artist = std::move(value); break;
      case kAlbum: album = std::move(value); break;
      case kMake: make = std::move(value); break;
      case kModel: model = std::move(value); break;
      case kSoftware:
      case kEncoder: software = std::move(value); break;
      case kLocation: location = std::move(value); break;
      case kDay: date = std::move(value); break;
      default: break;
    }
  }

  void setQuickTimeKey(const std::string& key, std::string value) {
    static constexpr struct {
      const char* key;
      uint32_t item;
    } kKeys[] = {
        {"com.apple.quicktime.title", kTitle},         {"com.apple.quicktime.artist", kArtist},
        {"com.apple.quicktime.album", kAlbum},         {"com.apple.quicktime.make", kMake},
        {"com.apple.quicktime.model", kModel},         {"com.apple.quicktime.software", kSoftware},
        {"com.apple.quicktime.location.ISO6709", kLocation}, {"com.apple.quicktime.creationdate", kDay},
    };
    for (const auto& entry : kKeys) {
      if (key == entry.key) return set(entry.item, std::move(value));
    }
  }
};

template <typename T>
std::optional<T> firstOf(const std::optional<T>& preferred, const std::optional<T>& fallback) {
  return preferred ? preferred : fallback;
}

/// Reads an MPEG-4 descriptor length: up to four 7-bit groups.
bool readDescriptorLength(Bytes bytes, size_t& at, size_t& length) {
  length = 0;
  for (int i = 0; i < 4; ++i) {
    if (!bytes.has(at, 1)) return false;
    uint8_t byte = bytes.u8(at++);
    length = (length << 7) | (byte & 0x7F);
    if (!(byte & 0x80)) return true;
  }
  return true;
}

/// What `esds` says about an MPEG-4 audio track.
struct AudioDecoderConfig {
  std::optional<uint8_t> objectType;
  std::optional<double> sampleRate;
};

/// Reads the sample rate of an MPEG-4 AudioSpecificConfig: the output rate when SBR (HE-AAC) is signalled.
std::optional<double> sampleRateFromAudioSpecificConfig(Bytes config) {
  static constexpr double kRates[] = {96000, 88200, 64000, 48000, 44100, 32000, 24000,
                                      22050, 16000, 12000, 11025, 8000,  7350};
  constexpr uint32_t kEscapeObjectType = 31, kSbr = 5, kParametricStereo = 29, kExplicitRate = 15;
  size_t bit = 0;
  bool complete = true;
  auto read = [&](size_t count) {
    uint32_t value = 0;
    for (size_t i = 0; i < count; ++i, ++bit) {
      if (!config.has(bit / 8, 1)) {
        complete = false;
        return 0u;
      }
      value = value << 1 | (config.u8(bit / 8) >> (7 - bit % 8) & 1);
    }
    return value;
  };
  auto readRate = [&]() -> double {
    const uint32_t index = read(4);
    if (index == kExplicitRate) return read(24);
    return index < std::size(kRates) ? kRates[index] : 0;
  };
  uint32_t objectType = read(5);
  if (objectType == kEscapeObjectType) objectType = 32 + read(6);
  double rate = readRate();
  read(4); // channelConfiguration
  if (objectType == kSbr || objectType == kParametricStereo) rate = readRate();
  return complete && rate > 0 ? std::optional(rate) : std::nullopt;
}

AudioDecoderConfig readEsds(Bytes esds) {
  size_t at = kFullBoxHeaderSize;
  size_t length;
  if (!esds.has(at, 1) || esds.u8(at++) != kEsDescriptorTag || !readDescriptorLength(esds, at, length)) return {};
  if (!esds.has(at, 3)) return {};
  uint8_t flags = esds.u8(at + 2);
  at += 3;
  if (flags & 0x80) at += 2;                                         // dependsOn_ES_ID
  if (flags & 0x40) at += esds.has(at, 1) ? 1 + esds.u8(at) : 1;    // URL
  if (flags & 0x20) at += 2;                                         // OCR_ES_Id
  if (!esds.has(at, 1) || esds.u8(at++) != kDecoderConfigTag || !readDescriptorLength(esds, at, length)) return {};
  if (!esds.has(at, 1)) return {};
  AudioDecoderConfig config;
  config.objectType = esds.u8(at);
  at += 13; // objectType, streamType, bufferSize, maxBitrate, avgBitrate
  if (esds.has(at, 1) && esds.u8(at++) == kDecoderSpecificInfoTag && readDescriptorLength(esds, at, length) &&
      esds.has(at, length)) {
    config.sampleRate = sampleRateFromAudioSpecificConfig(esds.slice(at, length));
  }
  return config;
}

/// The sample rate the codec's own configuration box states, for the codecs that can exceed the entry's limit.
std::optional<double> codecSampleRate(Bytes children) {
  if (auto srat = findBox(children, kSrat); srat && srat->has(kFullBoxHeaderSize, 4)) {
    return srat->u32(kFullBoxHeaderSize);
  }
  // ALACSpecificConfig: the rate is its last field, 20 bytes in.
  if (auto alac = findBox(children, kAlac); alac && alac->has(kFullBoxHeaderSize + 20, 4)) {
    return alac->u32(kFullBoxHeaderSize + 20);
  }
  // FLAC STREAMINFO: a 4-byte block header and 10 bytes of block and frame sizes, then a 20-bit rate.
  if (auto flac = findBox(children, kDfLa); flac && flac->has(kFullBoxHeaderSize + 14, 4)) {
    return flac->u32(kFullBoxHeaderSize + 14) >> 12;
  }
  return std::nullopt;
}

/// `isoVersion1` marks an ISO `AudioSampleEntryV1`, which has no QuickTime v1 fields before its child boxes.
void readAudioEntry(Bytes entry, bool isoVersion1, Track& track) {
  const size_t fields = kSampleEntryHeaderSize;
  if (!entry.has(fields, kAudioSampleEntrySize)) return;
  const uint16_t version = entry.u16(fields);
  double channels = entry.u16(fields + 8);
  double rate = entry.u32(fields + 16) / kFixed16;
  size_t children = fields + kAudioSampleEntrySize;
  if (version == 1 && !isoVersion1) {
    children += kAudioSampleEntryV1Extra;
  } else if (version == 2 && entry.has(children, kAudioSampleEntryV2Extra)) {
    uint64_t bits = entry.u64(children + 4);
    std::memcpy(&rate, &bits, sizeof(rate));
    channels = entry.u32(children + 12);
    children += kAudioSampleEntryV2Extra;
  }
  if (channels > 0) track.channelCount = channels;
  std::optional<double> codecRate;
  if (entry.has(children, 0)) {
    Bytes rest = entry.slice(children, entry.size - children);
    // QuickTime wraps the codec boxes in `wave`.
    if (auto wave = findBox(rest, kWave)) rest = *wave;
    codecRate = codecSampleRate(rest);
    if (auto esds = findBox(rest, kEsds)) {
      const AudioDecoderConfig config = readEsds(*esds);
      track.objectType = config.objectType;
      if (!codecRate) codecRate = config.sampleRate;
    }
  }
  if (codecRate && (!(rate > 0) || *codecRate > kMaxEntrySampleRate)) rate = *codecRate;
  if (rate > 0 && std::isfinite(rate)) track.sampleRate = rate;
}

void readSampleDescription(Bytes stsd, Track& track) {
  const size_t first = kFullBoxHeaderSize + 4; // entry_count
  if (!stsd.has(first, kSampleEntryHeaderSize)) return;
  const uint32_t size = stsd.u32(first);
  if (size < kSampleEntryHeaderSize || !stsd.has(first, size)) throw Unsupported{};
  Bytes entry = stsd.slice(first, size);
  track.format = entry.u32(4);
  if (track.handler == kVide && entry.has(kSampleEntryHeaderSize, kVisualSampleEntrySize - 8)) {
    track.codedWidth = entry.u16(kSampleEntryHeaderSize + 16);
    track.codedHeight = entry.u16(kSampleEntryHeaderSize + 18);
  } else if (track.handler == kSoun) {
    readAudioEntry(entry, stsd.u8(0) == 1, track);
  }
}

void readSampleSizes(Bytes stsz, Track& track) {
  if (!stsz.has(kFullBoxHeaderSize, 8)) return;
  const uint32_t uniformSize = stsz.u32(kFullBoxHeaderSize);
  const uint32_t count = stsz.u32(kFullBoxHeaderSize + 4);
  track.sampleCount = count;
  if (uniformSize != 0) {
    track.sampleBytes = uint64_t(uniformSize) * count;
    return;
  }
  const size_t table = kFullBoxHeaderSize + 8;
  if (!stsz.has(table, uint64_t(count) * 4)) throw Unsupported{};
  uint64_t total = 0;
  for (uint32_t i = 0; i < count; ++i) total += stsz.u32(table + size_t(i) * 4);
  track.sampleBytes = total;
}

void readTimeToSample(Bytes stts, Track& track) {
  if (!stts.has(kFullBoxHeaderSize, 4)) return;
  const uint32_t count = stts.u32(kFullBoxHeaderSize);
  const size_t table = kFullBoxHeaderSize + 4;
  if (!stts.has(table, uint64_t(count) * 8)) throw Unsupported{};
  for (uint32_t i = 0; i < count; ++i) {
    const uint64_t samples = stts.u32(table + size_t(i) * 8);
    track.decodeSamples += samples;
    track.decodeDuration += samples * stts.u32(table + size_t(i) * 8 + 4);
  }
}

void readCompactSampleSizes(Bytes stz2, Track& track) {
  if (!stz2.has(kFullBoxHeaderSize, 8)) return;
  const uint8_t fieldBits = stz2.u8(kFullBoxHeaderSize + 3);
  const uint32_t count = stz2.u32(kFullBoxHeaderSize + 4);
  track.sampleCount = count;
  const size_t table = kFullBoxHeaderSize + 8;
  if (fieldBits != 4 && fieldBits != 8 && fieldBits != 16) return;
  if (!stz2.has(table, (uint64_t(count) * fieldBits + 7) / 8)) throw Unsupported{};
  uint64_t total = 0;
  for (uint32_t i = 0; i < count; ++i) {
    if (fieldBits == 16) total += stz2.u16(table + size_t(i) * 2);
    else if (fieldBits == 8) total += stz2.u8(table + i);
    else total += (i % 2 == 0) ? stz2.u8(table + i / 2) >> 4 : stz2.u8(table + i / 2) & 0x0F;
  }
  track.sampleBytes = total;
}

/// The timescale and duration in `mvhd` or `mdhd`. A duration of all ones means that the writer did not know it.
struct Timing {
  uint32_t timescale;
  uint64_t duration;
};

std::optional<Timing> readTiming(Bytes box) {
  if (!box.has(0, 1)) return std::nullopt;
  const bool wide = box.u8(0) == 1;
  const size_t at = wide ? 20 : 12; // after version/flags and the creation and modification times
  if (!box.has(at, wide ? 12 : 8)) return std::nullopt;
  const uint64_t duration = wide ? box.u64(at + 4) : box.u32(at + 4);
  if (duration == (wide ? UINT64_MAX : UINT32_MAX)) throw Unsupported{};
  return Timing{box.u32(at), duration};
}

void readMediaBox(Bytes mdia, Track& track) {
  // hdlr first: the sample description layout depends on the handler.
  if (auto hdlr = findBox(mdia, kHdlr); hdlr && hdlr->has(8, 4)) track.handler = hdlr->u32(8);
  forEachRequiredBox(mdia, [&](const Box& box) {
    if (box.type == kMdhd) {
      if (const auto timing = readTiming(box.payload)) {
        track.timescale = timing->timescale;
        track.duration = timing->duration;
      }
    } else if (box.type == kMinf) {
      forEachRequiredBox(box.payload, [&](const Box& child) {
        if (child.type != kStbl) return;
        forEachRequiredBox(child.payload, [&](const Box& table) {
          if (table.type == kStsd) readSampleDescription(table.payload, track);
          else if (table.type == kStts) readTimeToSample(table.payload, track);
          else if (table.type == kStsz) readSampleSizes(table.payload, track);
          else if (table.type == kStz2) readCompactSampleSizes(table.payload, track);
        });
      });
    }
  });
}

/// The summed duration of the edits that show media; an empty edit (media time -1) only delays the start.
std::optional<uint64_t> editedDuration(Bytes edts) {
  const auto elst = findBox(edts, kElst);
  if (!elst || !elst->has(0, 8)) return std::nullopt;
  const bool wide = elst->u8(0) == 1;
  const size_t entrySize = wide ? 20 : 12;
  const uint32_t count = elst->u32(4);
  if (!elst->has(8, uint64_t(count) * entrySize)) return std::nullopt;
  uint64_t total = 0;
  for (uint32_t i = 0; i < count; ++i) {
    const size_t at = 8 + size_t(i) * entrySize;
    const bool empty = wide ? elst->u64(at + 8) == UINT64_MAX : elst->u32(at + 4) == UINT32_MAX;
    if (!empty) total += wide ? elst->u64(at) : elst->u32(at);
  }
  return total;
}

Track readTrack(Bytes trak) {
  Track track;
  forEachRequiredBox(trak, [&](const Box& box) {
    if (box.type == kTkhd && box.payload.has(0, 1)) {
      // version/flags, then times, track_ID, reserved and duration (24 or 36 bytes), then
      // reserved(8) and layer/alternate_group/volume/reserved(8), then matrix(36), width, height.
      const bool wide = box.payload.u8(0) == 1;
      const size_t matrixAt = (wide ? 36 : 24) + 16;
      if (!box.payload.has(matrixAt, 44)) return;
      track.id = box.payload.u32(wide ? 20 : 12);
      const uint64_t duration = wide ? box.payload.u64(28) : box.payload.u32(20);
      if (!track.presentedDuration && duration != (wide ? UINT64_MAX : UINT32_MAX)) track.presentedDuration = duration;
      track.enabled = (box.payload.u32(0) & kTrackEnabledFlag) != 0;
      // The matrix is a, b, u, c, d, v, x, y, w.
      track.matrixC = int32_t(box.payload.u32(matrixAt + 12)) / kFixed16;
      track.matrixD = int32_t(box.payload.u32(matrixAt + 16)) / kFixed16;
      track.headerWidth = box.payload.u32(matrixAt + 36) / kFixed16;
      track.headerHeight = box.payload.u32(matrixAt + 40) / kFixed16;
    } else if (box.type == kEdts) {
      if (const auto edited = editedDuration(box.payload)) track.presentedDuration = *edited;
    } else if (box.type == kMdia) {
      readMediaBox(box.payload, track);
    }
  });
  return track;
}

/// Clockwise display rotation as a multiple of 90. It comes from c and d, which a horizontal
/// mirror does not change, so a mirrored track keeps its real rotation.
double rotationDegrees(const Track& track) {
  const long quarterTurns = std::lround(std::atan2(-track.matrixC, track.matrixD) / (std::numbers::pi / 2));
  return double((quarterTurns + 4) % 4 * 90);
}

/// QuickTime `udta` text item: one or more (length, language, text) records; the first is used.
/// Text under a Macintosh language is Mac OS Roman, although many writers store UTF-8 there.
std::string quickTimeText(Bytes item) {
  if (!item.has(0, 4)) return {};
  const uint16_t length = item.u16(0);
  if (!item.has(4, length)) return {};
  std::string text = trimmedText(item.slice(4, length));
  if (isValidUtf8(text)) return text;
  return item.u16(2) < kFirstIsoLanguageCode ? macRomanToUtf8(text) : std::string();
}

/// iTunes / QuickTime metadata `data` box with a UTF-8 value.
std::optional<std::string> dataText(Bytes item) {
  auto data = findBox(item, kData);
  if (!data || !data->has(0, 8) || (data->u32(0) & 0x00FFFFFF) != kDataTypeUtf8) return std::nullopt;
  std::string text = trimmedText(data->slice(8, data->size - 8));
  return isValidUtf8(text) ? std::optional(std::move(text)) : std::nullopt;
}

/// `meta` is a full box in ISO files and a plain box in QuickTime files.
Bytes metaChildren(Bytes meta) {
  const bool plain = meta.has(4, 4) && meta.u32(4) == kHdlr;
  return plain ? meta : (meta.has(kFullBoxHeaderSize, 0) ? meta.slice(kFullBoxHeaderSize, meta.size - kFullBoxHeaderSize)
                                                          : Bytes{});
}

void readMeta(Bytes meta, Tags& quickTimeKeys, Tags& itemTags) {
  Bytes children = metaChildren(meta);
  std::vector<std::string> keys;
  uint32_t handler = 0;
  if (auto hdlr = findBox(children, kHdlr); hdlr && hdlr->has(8, 4)) handler = hdlr->u32(8);
  if (auto keyBox = findBox(children, kKeys); keyBox && keyBox->has(kFullBoxHeaderSize, 4)) {
    const uint32_t count = keyBox->u32(kFullBoxHeaderSize);
    size_t at = kFullBoxHeaderSize + 4;
    for (uint32_t i = 0; i < count && keys.size() < kMaxMetadataKeys && keyBox->has(at, 8); ++i) {
      const uint32_t size = keyBox->u32(at);
      if (size < 8 || !keyBox->has(at, size)) break;
      keys.push_back(keyBox->u32(at + 4) == kMdta ? trimmedText(keyBox->slice(at + 8, size - 8)) : std::string());
      at += size;
    }
  }
  auto ilst = findBox(children, kIlst);
  if (!ilst) return;
  forEachBox(*ilst, [&](const Box& item) {
    auto text = dataText(item.payload);
    if (!text) return;
    if (handler == kMdta) {
      // Item types are 1-based indexes into `keys`.
      if (item.type >= 1 && item.type <= keys.size()) quickTimeKeys.setQuickTimeKey(keys[item.type - 1], *text);
    } else {
      itemTags.set(item.type, *text);
    }
  });
}

/// 3GPP `loci`: language, a null-terminated place name, a role, then longitude, latitude and altitude in 16.16.
std::optional<Location> threeGppLocation(Bytes loci) {
  size_t at = kFullBoxHeaderSize + 2;
  if (!loci.has(at, 2)) return std::nullopt;
  const uint16_t mark = loci.u16(at);
  if (mark == 0xFEFF || mark == 0xFFFE) { // the name is UTF-16
    while (loci.has(at, 2) && loci.u16(at) != 0) at += 2;
    at += 2;
  } else {
    while (loci.has(at, 1) && loci.u8(at) != 0) ++at;
    ++at;
  }
  ++at; // role
  if (!loci.has(at, 12)) return std::nullopt;
  auto degrees = [&](size_t offset) { return int32_t(loci.u32(at + offset)) / kFixed16; };
  const double longitude = degrees(0), latitude = degrees(4);
  if (!isValidCoordinate(latitude, longitude)) return std::nullopt;
  return Location{latitude, longitude, degrees(8)};
}

void readUserData(Bytes udta, Tags& quickTimeKeys, Tags& itemTags, Tags& userData,
                  std::optional<Location>& threeGpp) {
  forEachBox(udta, [&](const Box& box) {
    if (box.type == kMeta) readMeta(box.payload, quickTimeKeys, itemTags);
    else if (box.type == kLoci) threeGpp = threeGppLocation(box.payload);
    else if ((box.type >> 24) == 0xA9) userData.set(box.type, quickTimeText(box.payload));
  });
}

/// `pread` with a 64-bit offset: plain `off_t` has 32 bits on 32-bit Android.
ssize_t readAt(int fd, void* buffer, size_t count, uint64_t offset) {
#ifdef __ANDROID__
  return ::pread64(fd, buffer, count, off64_t(offset));
#else
  static_assert(sizeof(off_t) == 8);
  return ::pread(fd, buffer, count, off_t(offset));
#endif
}

bool readFully(int fd, uint8_t* buffer, size_t count, uint64_t offset) {
  while (count > 0) {
    const ssize_t read = readAt(fd, buffer, count, offset);
    if (read < 0 && errno == EINTR) continue;
    if (read <= 0) return false;
    buffer += read;
    count -= size_t(read);
    offset += uint64_t(read);
  }
  return true;
}

bool isLeadingBox(uint32_t type) {
  for (uint32_t box : kQuickTimeLeadingBoxes) {
    if (type == box) return true;
  }
  return false;
}

bool isImageBrand(Bytes ftyp) {
  if (!ftyp.has(0, 4)) return false;
  for (uint32_t brand : kImageBrands) {
    if (ftyp.u32(0) == brand) return true; // major brand
  }
  return false;
}

/// The four characters of a code; a byte that is not printable ASCII becomes `?`.
std::string fourccText(uint32_t code) {
  std::string text;
  for (int shift = 24; shift >= 0; shift -= 8) {
    const char character = char(code >> shift & 0xFF);
    text += character >= ' ' && character <= '~' ? character : '?';
  }
  return text;
}

/// A top-level box header. `cutOff` marks a box that claims more bytes than the file holds.
struct TopLevelBox {
  uint32_t type;
  uint64_t payloadOffset;
  uint64_t payloadSize;
  bool cutOff;
};

std::optional<TopLevelBox> readTopLevelBox(int fd, uint64_t offset, uint64_t fileSize) {
  uint8_t header[kLargeBoxHeaderSize];
  if (offset + kBoxHeaderSize > fileSize || !readFully(fd, header, kBoxHeaderSize, offset)) return std::nullopt;
  Bytes bytes{header, kLargeBoxHeaderSize};
  uint64_t size = bytes.u32(0);
  uint64_t headerSize = kBoxHeaderSize;
  if (size == 1) {
    if (!readFully(fd, header + kBoxHeaderSize, 8, offset + kBoxHeaderSize)) return std::nullopt;
    size = bytes.u64(8);
    headerSize = kLargeBoxHeaderSize;
  } else if (size == 0) {
    size = fileSize - offset;
  }
  if (size < headerSize) return std::nullopt;
  return TopLevelBox{bytes.u32(4), offset + headerSize, size - headerSize, size > fileSize - offset};
}

struct Moov {
  std::vector<uint8_t> bytes;
  /// Where the box after `moov` starts.
  uint64_t end;
  uint64_t fileSize;
};

/// Finds the `moov` box among the top-level boxes and reads it whole.
std::optional<Moov> readMoov(int fd, bool* truncatedMoov) {
  struct stat info {};
  if (::fstat(fd, &info) != 0 || !S_ISREG(info.st_mode)) return std::nullopt;
  const uint64_t fileSize = uint64_t(info.st_size);
  uint64_t offset = 0;
  for (int index = 0; index < kMaxTopLevelBoxes; ++index) {
    const auto box = readTopLevelBox(fd, offset, fileSize);
    if (!box || (index == 0 && box->type != kFtyp && !isLeadingBox(box->type))) return std::nullopt;
    if (box->cutOff) {
      if (box->type == kMoov && truncatedMoov) *truncatedMoov = true;
      return std::nullopt;
    }
    if (box->type == kFtyp && box->payloadSize <= 256) {
      std::vector<uint8_t> ftyp(size_t(box->payloadSize));
      if (!readFully(fd, ftyp.data(), ftyp.size(), box->payloadOffset)) return std::nullopt;
      if (isImageBrand(Bytes{ftyp.data(), ftyp.size()})) return std::nullopt;
    } else if (box->type == kMoov) {
      if (box->payloadSize > kMaxMoovBytes) return std::nullopt;
      std::vector<uint8_t> moov(size_t(box->payloadSize));
      if (!readFully(fd, moov.data(), moov.size(), box->payloadOffset)) return std::nullopt;
      return Moov{std::move(moov), box->payloadOffset + box->payloadSize, fileSize};
    }
    offset = box->payloadOffset + box->payloadSize;
  }
  return std::nullopt;
}

/// `trex`: the sample defaults of one track's fragments.
void readTrackExtends(Bytes trex, std::vector<Track>& tracks) {
  if (!trex.has(kFullBoxHeaderSize, 16)) throw Unsupported{};
  for (Track& track : tracks) {
    if (track.id != trex.u32(kFullBoxHeaderSize)) continue;
    track.fragmentSampleDuration = trex.u32(kFullBoxHeaderSize + 8);
    track.fragmentSampleSize = trex.u32(kFullBoxHeaderSize + 12);
  }
}

/// Adds the samples of one `traf` to its track: `tfhd` defaults, then each `trun`.
void readTrackFragment(Bytes traf, std::vector<Track>& tracks) {
  constexpr uint32_t kBaseDataOffset = 0x01, kDescriptionIndex = 0x02, kDefaultDuration = 0x08,
                     kDefaultSize = 0x10;
  constexpr uint32_t kDataOffset = 0x01, kFirstSampleFlags = 0x04, kSampleDuration = 0x100, kSampleSize = 0x200,
                     kPerSampleFields = 0xF00;
  const auto tfhd = findBox(traf, kTfhd);
  if (!tfhd || !tfhd->has(0, 8)) throw Unsupported{};
  const uint32_t flags = tfhd->u32(0) & 0x00FFFFFF;
  const auto track = std::find_if(tracks.begin(), tracks.end(),
                                  [&](const Track& candidate) { return candidate.id == tfhd->u32(4); });
  if (track == tracks.end()) throw Unsupported{};
  size_t at = 8 + (flags & kBaseDataOffset ? 8 : 0) + (flags & kDescriptionIndex ? 4 : 0);
  uint32_t defaultDuration = track->fragmentSampleDuration, defaultSize = track->fragmentSampleSize;
  if (flags & kDefaultDuration) {
    if (!tfhd->has(at, 4)) throw Unsupported{};
    defaultDuration = tfhd->u32(at);
    at += 4;
  }
  if (flags & kDefaultSize) {
    if (!tfhd->has(at, 4)) throw Unsupported{};
    defaultSize = tfhd->u32(at);
  }
  forEachRequiredBox(traf, [&](const Box& box) {
    if (box.type != kTrun) return;
    const Bytes trun = box.payload;
    if (!trun.has(0, 8)) throw Unsupported{};
    const uint32_t runFlags = trun.u32(0) & 0x00FFFFFF;
    const uint32_t count = trun.u32(4);
    const size_t first = 8 + (runFlags & kDataOffset ? 4 : 0) + (runFlags & kFirstSampleFlags ? 4 : 0);
    const size_t stride = 4 * size_t(std::popcount(runFlags & kPerSampleFields));
    if (!trun.has(first, uint64_t(count) * stride)) throw Unsupported{};
    uint64_t duration = uint64_t(count) * defaultDuration, bytes = uint64_t(count) * defaultSize;
    if (runFlags & (kSampleDuration | kSampleSize)) {
      const size_t sizeAt = runFlags & kSampleDuration ? 4 : 0;
      if (runFlags & kSampleDuration) duration = 0;
      if (runFlags & kSampleSize) bytes = 0;
      for (uint32_t i = 0; i < count; ++i) {
        const size_t sample = first + size_t(i) * stride;
        if (runFlags & kSampleDuration) duration += trun.u32(sample);
        if (runFlags & kSampleSize) bytes += trun.u32(sample + sizeAt);
      }
    }
    track->sampleCount += count;
    track->sampleBytes += bytes;
    track->decodeSamples += count;
    track->decodeDuration += duration;
  });
}

/// Adds the samples of each `moof` after `moov` to their tracks. A box cut off by the end of the
/// file ends the scan: it is the fragment a recorder is still writing.
void readFragments(int fd, const Moov& moov, std::vector<Track>& tracks) {
  std::vector<uint8_t> moof;
  uint64_t offset = moov.end;
  for (int index = 0;; ++index) {
    if (index == kMaxFragmentBoxes) throw Unsupported{};
    const auto box = readTopLevelBox(fd, offset, moov.fileSize);
    if (!box || box->cutOff) return;
    if (box->type == kMoof) {
      if (box->payloadSize > kMaxMoovBytes) throw Unsupported{};
      moof.resize(size_t(box->payloadSize));
      if (!readFully(fd, moof.data(), moof.size(), box->payloadOffset)) throw Unsupported{};
      forEachRequiredBox(Bytes{moof.data(), moof.size()}, [&](const Box& child) {
        if (child.type == kTraf) readTrackFragment(child.payload, tracks);
      });
    }
    offset = box->payloadOffset + box->payloadSize;
  }
}

} // namespace

std::optional<ContainerHeader> readHeader(int fd, bool* truncatedMoov) noexcept {
  try {
    const auto moov = readMoov(fd, truncatedMoov);
    if (!moov) return std::nullopt;
    Bytes bytes{moov->bytes.data(), moov->bytes.size()};

    uint32_t timescale = 0;
    uint64_t duration = 0;
    std::optional<double> movieCreatedMs;
    std::optional<Bytes> movieExtends;
    std::vector<Track> tracks;
    std::optional<Location> threeGpp;
    Tags quickTimeKeys, itemTags, userData;

    forEachRequiredBox(bytes, [&](const Box& box) {
      switch (box.type) {
        case kMvhd: {
          const auto timing = readTiming(box.payload);
          if (!timing) return;
          timescale = timing->timescale;
          duration = timing->duration;
          const double created = box.payload.u8(0) == 1 ? double(box.payload.u64(4)) : double(box.payload.u32(4));
          movieCreatedMs = (created - kSecondsFrom1904To1970) * kMillisPerSecond;
          break;
        }
        case kTrak:
          if (tracks.size() == kMaxTracks) throw Unsupported{};
          tracks.push_back(readTrack(box.payload));
          break;
        case kUdta: readUserData(box.payload, quickTimeKeys, itemTags, userData, threeGpp); break;
        case kMeta: readMeta(box.payload, quickTimeKeys, itemTags); break;
        case kMvex: movieExtends = box.payload; break;
        default: break;
      }
    });
    if (timescale == 0) return std::nullopt;
    double durationMs = double(duration) / timescale * kMillisPerSecond;
    // Fragmented files keep their sample tables in `moof` boxes after `moov`, and often leave the durations zero.
    if (movieExtends) {
      forEachRequiredBox(*movieExtends, [&](const Box& box) {
        if (box.type == kTrex) readTrackExtends(box.payload, tracks);
      });
      readFragments(fd, *moov, tracks);
      for (Track& track : tracks) {
        track.duration = std::max(track.duration, track.decodeDuration);
        durationMs = std::max(durationMs, track.seconds() * kMillisPerSecond);
      }
    }
    if (!(durationMs > 0)) return std::nullopt;

    ContainerHeader header;
    header.durationMs = durationMs;
    double bitRate = 0;
    // A disabled track is not presented, such as the chapter images of an audiobook. A file
    // without any enabled track is written wrong, and players show all of its tracks.
    const bool anyEnabled = std::any_of(tracks.begin(), tracks.end(), [](const Track& track) { return track.enabled; });
    for (const Track& track : tracks) {
      const double seconds = track.seconds();
      if (seconds > 0) bitRate += double(track.sampleBytes) * 8 / seconds;
      if (anyEnabled && !track.enabled) continue;
      if (track.handler == kVide && !header.video && track.format != 0) {
        VideoTrack video;
        video.width = track.codedWidth > 0 ? track.codedWidth : track.headerWidth;
        video.height = track.codedHeight > 0 ? track.codedHeight : track.headerHeight;
        video.rotationDegrees = rotationDegrees(track);
        video.frameRate = track.frameRate(timescale);
        video.codecTag = fourccText(track.format);
        header.video = video;
      } else if (track.handler == kSoun && !header.audio && track.format != 0) {
        AudioTrack audio;
        audio.sampleRate = track.sampleRate;
        audio.channelCount = track.channelCount;
        audio.objectType = track.objectType;
        audio.codecTag = fourccText(track.format);
        header.audio = audio;
      }
    }
    if (!header.video && !header.audio) return std::nullopt;
    if (bitRate > 0) header.bitRate = bitRate;

    // QuickTime `mdta` keys (what iPhones write) win over iTunes items, which win over `udta` atoms.
    auto pick = [&](std::optional<std::string> Tags::*field) {
      return firstOf(quickTimeKeys.*field, firstOf(itemTags.*field, userData.*field));
    };
    header.title = pick(&Tags::title);
    header.artist = pick(&Tags::artist);
    header.album = pick(&Tags::album);
    header.make = pick(&Tags::make);
    header.model = pick(&Tags::model);
    header.software = pick(&Tags::software);
    if (auto location = pick(&Tags::location)) header.location = parseIso6709(*location);
    if (!header.location) header.location = threeGpp;
    auto taggedDate = pick(&Tags::date);
    header.capturedAtMs = realDate(taggedDate ? parseIso8601(*taggedDate) : std::nullopt);
    if (!header.capturedAtMs) header.capturedAtMs = realDate(movieCreatedMs);
    return header;
  } catch (...) {
    // `Unsupported`, or an allocation failure on a hostile size: let the platform reader try.
    return std::nullopt;
  }
}

} // namespace margelo::nitro::mediameta::isobmff
