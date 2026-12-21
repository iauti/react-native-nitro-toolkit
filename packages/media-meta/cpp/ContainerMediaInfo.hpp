#pragma once

#include "MediaInfo.hpp"

#include <optional>

namespace margelo::nitro::mediameta {

/// Named so Swift imports the return type.
using OptionalMediaInfo = std::optional<MediaInfo>;

/**
 * Reads the audio/video metadata of the MP4, MOV, M4A or 3GP file open at `fd`
 * from its `moov` box, without AVFoundation or MediaExtractor.
 *
 * `uri`, `name`, `mimeType`, `byteCount` and `modifiedAt` are left empty: the
 * caller has them. Returns `std::nullopt` when the reader does not understand
 * the file; the caller then uses the platform reader.
 */
OptionalMediaInfo readContainerMediaInfo(int fd) noexcept;

/// Like `readContainerMediaInfo`, and sets `truncatedMoov` when the file is cut
/// off inside its `moov` box: then no reader can use it.
OptionalMediaInfo readContainerMediaInfo(int fd, bool& truncatedMoov) noexcept;

} // namespace margelo::nitro::mediameta
