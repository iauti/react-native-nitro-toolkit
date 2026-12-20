#pragma once

#include <filesystem>

namespace margelo::nitro::zip {

/** A unique path next to `destination`. Whatever is there is removed at the end of the scope. */
class Staging {
public:
  explicit Staging(const std::filesystem::path& destination);
  ~Staging();
  Staging(const Staging&) = delete;
  Staging& operator=(const Staging&) = delete;

  const std::filesystem::path path;
};

/** Moves a finished file to `destination`. Without `replace`, it never replaces an existing entry. */
void installFile(const std::filesystem::path& staged, const std::filesystem::path& destination, bool replace);

/** Also true for a broken symbolic link. */
bool entryExists(const std::filesystem::path& path);

} // namespace margelo::nitro::zip
