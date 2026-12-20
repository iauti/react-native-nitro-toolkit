#pragma once

#include "IsoBmffReader.hpp"

#include <optional>
#include <string>

/// Parsers for the text values that containers carry: dates, locations and encodings.
namespace margelo::nitro::mediameta::isobmff {

/// Parses `2024-05-01T12:30:00+0200`, `…+02:00`, `…Z` or `…12:30:00.5Z` to ms since 1970 UTC.
/// Without a zone the time is read as UTC.
std::optional<double> parseIso8601(const std::string& text);

/// Parses the decimal-degrees form of ISO 6709 (`+37.3349-122.0090+010.000/`). Other forms
/// (degrees and minutes) give out-of-range numbers and return nullopt. Same rules as the
/// Swift and Kotlin parsers.
std::optional<Location> parseIso6709(const std::string& text);

/// Whether both coordinates are inside the WGS 84 range.
bool isValidCoordinate(double latitude, double longitude);

/// Whether `text` is well-formed UTF-8. JNI aborts a debuggable app on anything else.
bool isValidUtf8(const std::string& text);

/// Converts Mac OS Roman, the encoding of old QuickTime text items, to UTF-8.
std::string macRomanToUtf8(const std::string& text);

} // namespace margelo::nitro::mediameta::isobmff
