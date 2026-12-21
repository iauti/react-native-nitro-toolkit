// Host test for the ISO BMFF header reader. Run with `bun run test:cpp`.
// Fixtures come from tests/cpp/make-fixtures.sh.
#include "../../cpp/IsoBmffReader.hpp"
#include "BoxBuilder.hpp"

#include <algorithm>
#include <chrono>
#include <cmath>
#include <cstdio>
#include <fcntl.h>
#include <fstream>
#include <iterator>
#include <random>
#include <string>
#include <unistd.h>

using namespace margelo::nitro::mediameta::isobmff;

static int failures = 0;

static bool check(bool ok, const char* condition, int line) {
  if (!ok) {
    std::fprintf(stderr, "IsoBmffReaderTest.cpp:%d: CHECK failed: %s\n", line, condition);
    ++failures;
  }
  return ok;
}

#define CHECK(condition) check(bool(condition), #condition, __LINE__)

static bool near(double actual, double expected, double tolerance) { return std::fabs(actual - expected) <= tolerance; }

static std::optional<ContainerHeader> read(const std::string& path, bool* truncatedMoov = nullptr) {
  const int fd = ::open(path.c_str(), O_RDONLY);
  if (fd < 0) {
    std::fprintf(stderr, "cannot open %s\n", path.c_str());
    ++failures;
    return std::nullopt;
  }
  auto header = readHeader(fd, truncatedMoov);
  ::close(fd);
  return header;
}

static std::string writeTemp(const std::string& name, const std::string& bytes) {
  const std::string path = "/tmp/media-meta-" + name;
  FILE* file = std::fopen(path.c_str(), "wb");
  std::fwrite(bytes.data(), 1, bytes.size(), file);
  std::fclose(file);
  return path;
}

static std::optional<ContainerHeader> readMovie(const std::string& moovChildren, const std::string& after = "") {
  return read(writeTemp("built.mp4", boxes::movie(moovChildren) + after));
}

static std::optional<double> frameRate(const std::optional<ContainerHeader>& header) {
  return header && header->video ? header->video->frameRate : std::nullopt;
}

/// Frame rates from the edit list and the decode durations, and fragmented files.
static void checkTiming() {
  using namespace boxes;
  const std::string sizes25 = box("stsz", be32(0) + be32(1000) + be32(25));
  // 25 frames of 40 ms; mdhd also counts an 80 ms B-frame delay, which the edit skips.
  auto h = readMovie(mvhd() + trak({.duration = 1080, .sampleSizes = sizes25, .timeToSample = stts(25, 40),
                                    .edits = edts({{1000, 80}})}));
  CHECK(frameRate(h) == 25);
  // An empty edit delays the start; it shows no frames.
  h = readMovie(mvhd(1500) + trak({.duration = 1500, .sampleSizes = sizes25, .timeToSample = stts(25, 40),
                                   .edits = edts({{500, -1}, {1000, 0}})}));
  CHECK(frameRate(h) == 25);
  // A trimmed export: the edit shows 1 s of 4 s of samples, so the rate comes from the samples.
  h = readMovie(mvhd() + trak({.duration = 4000, .sampleSizes = box("stsz", be32(0) + be32(1000) + be32(100)),
                               .timeToSample = stts(100, 40), .edits = edts({{1000, 0}})}));
  CHECK(frameRate(h) == 25);

  // Fragmented: trex gives 50-byte samples; one run uses the tfhd duration, one has its own fields.
  const std::string moov = mvhd(0) + trak({.duration = 0, .sampleSizes = box("stsz", be32(0) + be32(0) + be32(0))}) +
                           box("mvex", box("trex", be32(0) + be32(1) + be32(1) + be32(0) + be32(50) + be32(0)));
  const std::string tfhd = box("tfhd", be32(0x08) + be32(1) + be32(40));
  std::string samples;
  for (int i = 0; i < 5; ++i) samples += be32(40) + be32(100);
  const std::string runs = box("trun", be32(0) + be32(25)) + box("trun", be32(0x300) + be32(5) + samples);
  const std::string fragment = box("moof", box("traf", tfhd + runs)) + box("mdat", zeros(16));
  if (h = readMovie(moov, fragment + fragment); CHECK(h && h->video)) {
    CHECK(h->durationMs == 2400);
    CHECK(h->video->frameRate == 25);
    CHECK(h->bitRate && near(*h->bitRate, 2 * (25 * 50 + 5 * 100) * 8 / 2.4, 1e-6));
  }
  // A fragment still being written ends the scan.
  if (h = readMovie(moov, fragment + be32(1000) + "moof"); CHECK(h.has_value())) CHECK(h->durationMs == 1200);
  // More samples than the run holds, and a run for a track that does not exist.
  CHECK(!readMovie(moov, box("moof", box("traf", tfhd + box("trun", be32(0x300) + be32(UINT32_MAX))))));
  CHECK(!readMovie(moov, box("moof", box("traf", box("tfhd", be32(0) + be32(9)) + runs))));
  // No fragments at all: nothing gives a duration.
  CHECK(!readMovie(moov));
}

/// Headers that ffmpeg does not write: hostile sizes, unknown values and rare but valid features.
static void checkBuiltHeaders() {
  using namespace boxes;
  const TrackOptions sound{.handler = "soun", .format = "mp4a"};
  const auto userData = [](const std::string& item) { return mvhd() + trak() + box("udta", item); };

  if (auto h = readMovie(mvhd() + trak() + trak(sound)); CHECK(h.has_value())) {
    CHECK(h->durationMs == 1000 && h->video && h->audio);
    CHECK(h->video->frameRate == 30 && h->video->rotationDegrees == 0);
  }

  // Sizes that wrap to a small value in a 32-bit size_t.
  CHECK(!readMovie(mvhd() + trak() + be32(1) + "free" + be64(1ull << 32)));
  CHECK(!readMovie(mvhd() + trak({.sampleSizes = box("stsz", be32(0) + be32(0) + be32(1u << 30))})));

  // A damaged track must not leave a partial result, such as a video reported as audio only.
  CHECK(!readMovie(mvhd() + trak(sound) + be32(4) + "trak" + zeros(8)));

  // All ones means an unknown duration.
  CHECK(!readMovie(mvhd(UINT32_MAX) + trak()));
  CHECK(!readMovie(mvhdWide(0, UINT64_MAX) + trak()));
  CHECK(!readMovie(mvhd() + trak({.duration = UINT32_MAX})));

  // A version 1 creation time far outside the calendar.
  if (auto h = readMovie(mvhdWide(UINT64_MAX, 1000) + trak()); CHECK(h.has_value())) CHECK(!h->capturedAtMs);

  // More tracks than any real file has.
  std::string manyTracks = mvhd() + trak();
  for (int i = 0; i < 100; ++i) manyTracks += box("trak", "");
  CHECK(!readMovie(manyTracks));

  // An audiobook: the chapter images are a disabled video track.
  if (auto h = readMovie(mvhd() + trak({.format = "jpeg", .flags = 0}) + trak(sound)); CHECK(h.has_value())) {
    CHECK(!h->video && h->audio);
  }
  if (auto h = readMovie(mvhd() + trak({.flags = 0})); CHECK(h.has_value())) CHECK(h->video.has_value());

  const auto rotation = [](double a, double b, double c, double d) {
    auto h = readMovie(mvhd() + trak({.a = a, .b = b, .c = c, .d = d}));
    return h && h->video ? h->video->rotationDegrees : -1;
  };
  CHECK(rotation(0, 1, -1, 0) == 90);
  CHECK(rotation(-1, 0, 0, -1) == 180);
  CHECK(rotation(0, -1, 1, 0) == 270);
  CHECK(rotation(-1, 0, 0, 1) == 0);      // mirrored only
  CHECK(rotation(0, -1, -1, 0) == 90);    // mirrored, then turned
  CHECK(rotation(0.9, 0.1, -0.1, 0.9) == 0); // not a quarter turn: the nearest one

  const std::string macRoman = "Caf\x8E";
  if (auto h = readMovie(userData(box("\xA9nam", be16(4) + be16(0) + macRoman))); CHECK(h.has_value())) {
    CHECK(h->title == "Caf\u00E9");
  }
  // The same bytes under an ISO language code must be UTF-8, and are not.
  if (auto h = readMovie(userData(box("\xA9nam", be16(4) + be16(0x55C4) + macRoman))); CHECK(h.has_value())) {
    CHECK(!h->title);
  }
  if (auto h = readMovie(mvhd() + trak({.format = "\xFF\x01vc"})); CHECK(h.has_value())) CHECK(h->video->codecTag == "??vc");

  const std::string position = fixed16(-122.5) + fixed16(37.25) + fixed16(10);
  for (const std::string& name : {std::string("Cupertino\0", 10), std::string("\xFE\xFF\0C\0\0", 6)}) {
    const auto h = readMovie(userData(box("loci", be32(0) + be16(0x55C4) + name + zeros(1) + position + zeros(2))));
    if (CHECK(h && h->location)) {
      CHECK(h->location->latitude == 37.25 && h->location->longitude == -122.5 && h->location->altitude == 10);
    }
  }
}

int main(int argc, char** argv) {
  const std::string dir = argc > 1 ? argv[1] : "tests/cpp/fixtures";
  constexpr double kFirstMay1015Utc = 1714558500000;
  constexpr double kFirstMay1030Utc = 1714559400000;

  if (auto h = read(dir + "/rotated-faststart.mp4"); CHECK(h.has_value())) {
    CHECK(near(h->durationMs, 500, 30));
    CHECK(h->video && h->video->codecTag == "avc1");
    CHECK(h->video && h->video->width == 64 && h->video->height == 48);
    CHECK(h->video && h->video->rotationDegrees == 90);
    CHECK(h->video && h->video->frameRate && near(*h->video->frameRate, 30, 1));
    CHECK(h->audio && h->audio->codecTag == "mp4a" && h->audio->objectType == 0x40);
    CHECK(h->audio && h->audio->sampleRate == 44100 && h->audio->channelCount == 2);
    CHECK(h->title == "Fixture clip");
    CHECK(h->artist == "Media Meta");
    CHECK(h->capturedAtMs == kFirstMay1015Utc);
    CHECK(h->bitRate && *h->bitRate > 0);
  }

  if (auto h = read(dir + "/moov-at-end.mp4"); CHECK(h.has_value())) {
    CHECK(h->video && h->video->rotationDegrees == 0);
    CHECK(h->audio && h->audio->channelCount == 1);
    CHECK(!h->capturedAtMs);
  }

  if (auto h = read(dir + "/iphone-style.mov"); CHECK(h.has_value())) {
    CHECK(h->video && h->video->codecTag == "hvc1");
    CHECK(h->audio && h->audio->codecTag == "sowt");
    CHECK(h->audio && h->audio->sampleRate == 48000 && h->audio->channelCount == 2);
    CHECK(h->make == "Apple");
    CHECK(h->model == "iPhone 15 Pro");
    CHECK(h->software == "17.4");
    CHECK(h->location && near(h->location->latitude, 37.3349, 1e-9) && near(h->location->longitude, -122.009, 1e-9));
    CHECK(h->location && h->location->altitude && near(*h->location->altitude, 10, 1e-9));
    CHECK(h->capturedAtMs == kFirstMay1030Utc);
  }

  if (auto h = read(dir + "/audio.m4a"); CHECK(h.has_value())) {
    CHECK(!h->video);
    CHECK(h->audio && h->audio->sampleRate == 22050 && h->audio->channelCount == 1);
  }

  if (auto h = read(dir + "/mp3-in.mp4"); CHECK(h.has_value())) {
    CHECK(h->audio && h->audio->objectType == 0x6B);
  }

  for (const char* name : {"aac96.m4a", "alac96.m4a", "flac96.mp4"}) {
    auto h = read(dir + "/" + name);
    CHECK(h && h->audio && h->audio->sampleRate == 96000 && h->audio->channelCount == 2);
  }

  // ffprobe: duration 0.523242 s, avg_frame_rate 25600/893.
  if (auto h = read(dir + "/fragmented.mp4"); CHECK(h.has_value())) {
    CHECK(near(h->durationMs, 523.242, 0.01));
    CHECK(h->video && h->video->frameRate && near(*h->video->frameRate, 25600.0 / 893, 1e-9));
    CHECK(h->audio && h->audio->sampleRate == 44100);
    CHECK(h->bitRate && *h->bitRate > 0);
  }

  checkBuiltHeaders();
  checkTiming();

  CHECK(!read(writeTemp("notes.txt", "plain text, not a container")));
  const std::string heic("\0\0\0\x18" "ftypheic\0\0\0\0mif1heic", 24);
  CHECK(!read(writeTemp("fake.heic", heic)));
  CHECK(!read(writeTemp("empty.mp4", "")));
  // A moov that claims more bytes than the file holds.
  const std::string truncated("\0\0\0\x10" "ftypisom\0\0\0\0" "\x7f\0\0\0moov", 24);
  bool truncatedMoov = false;
  CHECK(!read(writeTemp("truncated.mp4", truncated), &truncatedMoov) && truncatedMoov);
  // A cut-off `mdat` is not a cut-off header.
  truncatedMoov = false;
  const std::string cutMdat("\0\0\0\x10" "ftypisom\0\0\0\0" "\x7f\0\0\0mdat", 24);
  CHECK(!read(writeTemp("truncated.mp4", cutMdat), &truncatedMoov) && !truncatedMoov);

  // Damaged files must give nullopt or a header, never a crash (run under -fsanitize=address,undefined).
  for (const char* name : {"rotated-faststart.mp4", "iphone-style.mov", "audio.m4a", "alac96.m4a", "fragmented.mp4"}) {
    std::ifstream in(dir + "/" + name, std::ios::binary);
    const std::string original((std::istreambuf_iterator<char>(in)), std::istreambuf_iterator<char>());
    std::mt19937 random(42);
    for (int run = 0; run < 2000; ++run) {
      std::string bytes = original;
      // Flips land in the first or last 8 KiB, where ftyp and moov live in these fixtures.
      const size_t span = std::min<size_t>(bytes.size(), 8192);
      for (int flip = 0; flip < 8; ++flip) {
        const size_t at = random() % span;
        bytes[flip % 2 ? at : bytes.size() - 1 - at] = char(random());
      }
      read(writeTemp("mutated.mp4", bytes));
    }
  }

  if (argc > 2) {
    const auto start = std::chrono::steady_clock::now();
    constexpr int kRuns = 100;
    for (int i = 0; i < kRuns; ++i) CHECK(read(argv[2]).has_value());
    const double ms = std::chrono::duration<double, std::milli>(std::chrono::steady_clock::now() - start).count();
    std::printf("readHeader(%s): %.3f ms per call\n", argv[2], ms / kRuns);
  }

  if (failures > 0) {
    std::fprintf(stderr, "%d check(s) failed\n", failures);
    return 1;
  }
  std::printf("IsoBmffReader: all checks passed\n");
  return 0;
}
