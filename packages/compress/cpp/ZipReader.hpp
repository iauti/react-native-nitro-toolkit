#pragma once

#include <cstdint>
#include <filesystem>
#include <vector>

namespace margelo::nitro::zip {

struct ExtractedZip {
  std::vector<std::filesystem::path> files;
  uint64_t byteCount;
};

/**
 * Extracts an archive into a directory. The archive is untrusted input: entry names cannot leave
 * `destination`, and the content cannot be larger than `maxByteCount`. When it fails before the
 * files are moved into place, `destination` is unchanged.
 */
ExtractedZip extractZip(const std::filesystem::path& source, const std::filesystem::path& destination, bool replace,
                        uint64_t maxByteCount);

} // namespace margelo::nitro::zip
