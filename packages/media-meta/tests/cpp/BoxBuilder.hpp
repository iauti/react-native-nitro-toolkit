#pragma once

#include <cstdint>
#include <string>

/// Builds small ISO BMFF files in memory, for headers that ffmpeg does not write.
namespace boxes {

inline std::string be16(uint32_t value) { return {char(value >> 8), char(value)}; }
inline std::string be32(uint32_t value) { return be16(value >> 16) + be16(value); }
inline std::string be64(uint64_t value) { return be32(uint32_t(value >> 32)) + be32(uint32_t(value)); }
inline std::string fixed16(double value) { return be32(uint32_t(int32_t(value * 65536))); }
inline std::string zeros(size_t count) { return std::string(count, '\0'); }
inline std::string box(const std::string& type, const std::string& payload) {
  return be32(uint32_t(payload.size() + 8)) + type + payload;
}

struct TrackOptions {
  std::string handler = "vide";
  std::string format = "avc1";
  uint32_t flags = 7; // enabled, in movie, in preview
  double a = 1, b = 0, c = 0, d = 1;
  uint32_t duration = 1000;
  /// Replaces the sample size table: 30 samples of 1000 bytes.
  std::string sampleSizes = box("stsz", be32(0) + be32(1000) + be32(30));
};

inline std::string mvhd(uint32_t duration = 1000) {
  return box("mvhd", be32(0) + be32(0) + be32(0) + be32(1000) + be32(duration) + zeros(80));
}

inline std::string mvhdWide(uint64_t created, uint64_t duration) {
  return box("mvhd", be32(1u << 24) + be64(created) + be64(0) + be32(1000) + be64(duration) + zeros(80));
}

inline std::string trak(const TrackOptions& options = {}) {
  const std::string matrix = fixed16(options.a) + fixed16(options.b) + be32(0) + fixed16(options.c) +
                             fixed16(options.d) + be32(0) + be32(0) + be32(0) + be32(0x40000000);
  const std::string tkhd = box("tkhd", be32(options.flags) + zeros(8) + be32(1) + zeros(4) + be32(1000) + zeros(16) +
                                           matrix + fixed16(640) + fixed16(480));
  const std::string fields = options.handler == "vide" ? zeros(16) + be16(640) + be16(480) + zeros(50)
                                                       : zeros(8) + be16(2) + be16(16) + zeros(4) + be32(44100u << 16);
  const std::string stsd = box("stsd", be32(0) + be32(1) + box(options.format, zeros(6) + be16(1) + fields));
  return box("trak", tkhd + box("mdia", box("mdhd", be32(0) + zeros(8) + be32(1000) + be32(options.duration) + zeros(4)) +
                                            box("hdlr", be32(0) + be32(0) + options.handler + zeros(13)) +
                                            box("minf", box("stbl", stsd + options.sampleSizes))));
}

inline std::string movie(const std::string& moovChildren) {
  return box("ftyp", "isom" + zeros(4)) + box("moov", moovChildren);
}

} // namespace boxes
