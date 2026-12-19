#pragma once

#include <filesystem>
#include <string>

namespace margelo::nitro::zip {

/** Accepts a `file://` URI or an absolute path. */
std::filesystem::path pathFromUri(const std::string& uri);

std::string uriFromPath(const std::filesystem::path& path);

} // namespace margelo::nitro::zip
