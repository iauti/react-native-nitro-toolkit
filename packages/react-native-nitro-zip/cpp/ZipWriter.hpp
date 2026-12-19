#pragma once

#include <cstdint>
#include <filesystem>

namespace margelo::nitro::zip {

struct WrittenZip {
  uint64_t byteCount;
  uint64_t entryCount;
};

/** Archives one file, or the contents of a directory. Symbolic links are skipped. */
WrittenZip writeZip(const std::filesystem::path& source, const std::filesystem::path& destination, bool replace);

} // namespace margelo::nitro::zip
