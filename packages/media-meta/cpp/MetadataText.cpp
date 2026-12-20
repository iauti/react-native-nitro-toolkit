#include "MetadataText.hpp"

#include <algorithm>
#include <cctype>
#include <cmath>
#include <cstdint>
#include <cstdio>

namespace margelo::nitro::mediameta::isobmff {

namespace {

constexpr double kMillisPerSecond = 1000.0;
constexpr double kMaxLatitude = 90;
constexpr double kMaxLongitude = 180;

/// Unicode code points of the Mac OS Roman bytes 0x80–0xFF.
constexpr char16_t kMacRomanHighHalf[128] = {
    0x00C4, 0x00C5, 0x00C7, 0x00C9, 0x00D1, 0x00D6, 0x00DC, 0x00E1, 0x00E0, 0x00E2, 0x00E4, 0x00E3,
    0x00E5, 0x00E7, 0x00E9, 0x00E8, 0x00EA, 0x00EB, 0x00ED, 0x00EC, 0x00EE, 0x00EF, 0x00F1, 0x00F3,
    0x00F2, 0x00F4, 0x00F6, 0x00F5, 0x00FA, 0x00F9, 0x00FB, 0x00FC, 0x2020, 0x00B0, 0x00A2, 0x00A3,
    0x00A7, 0x2022, 0x00B6, 0x00DF, 0x00AE, 0x00A9, 0x2122, 0x00B4, 0x00A8, 0x2260, 0x00C6, 0x00D8,
    0x221E, 0x00B1, 0x2264, 0x2265, 0x00A5, 0x00B5, 0x2202, 0x2211, 0x220F, 0x03C0, 0x222B, 0x00AA,
    0x00BA, 0x03A9, 0x00E6, 0x00F8, 0x00BF, 0x00A1, 0x00AC, 0x221A, 0x0192, 0x2248, 0x2206, 0x00AB,
    0x00BB, 0x2026, 0x00A0, 0x00C0, 0x00C3, 0x00D5, 0x0152, 0x0153, 0x2013, 0x2014, 0x201C, 0x201D,
    0x2018, 0x2019, 0x00F7, 0x25CA, 0x00FF, 0x0178, 0x2044, 0x20AC, 0x2039, 0x203A, 0xFB01, 0xFB02,
    0x2021, 0x00B7, 0x201A, 0x201E, 0x2030, 0x00C2, 0x00CA, 0x00C1, 0x00CB, 0x00C8, 0x00CD, 0x00CE,
    0x00CF, 0x00CC, 0x00D3, 0x00D4, 0xF8FF, 0x00D2, 0x00DA, 0x00DB, 0x00D9, 0x0131, 0x02C6, 0x02DC,
    0x00AF, 0x02D8, 0x02D9, 0x02DA, 0x00B8, 0x02DD, 0x02DB, 0x02C7,
};

int64_t daysFromCivil(int year, unsigned month, unsigned day) {
  // Howard Hinnant's algorithm: days since 1970-01-01 in the proleptic Gregorian calendar.
  year -= month <= 2;
  const int64_t era = (year >= 0 ? year : year - 399) / 400;
  const unsigned yearOfEra = unsigned(year - era * 400);
  const unsigned dayOfYear = (153 * (month + (month > 2 ? -3 : 9)) + 2) / 5 + day - 1;
  const unsigned dayOfEra = yearOfEra * 365 + yearOfEra / 4 - yearOfEra / 100 + dayOfYear;
  return era * 146097 + int64_t(dayOfEra) - 719468;
}

} // namespace

std::optional<double> parseIso8601(const std::string& text) {
  int year, month, day, hour, minute, second, consumed = 0;
  if (std::sscanf(text.c_str(), "%4d-%2d-%2dT%2d:%2d:%2d%n", &year, &month, &day, &hour, &minute, &second,
                  &consumed) != 6) {
    return std::nullopt;
  }
  if (month < 1 || month > 12 || day < 1 || day > 31 || hour > 23 || minute > 59 || second > 60) return std::nullopt;
  size_t at = size_t(consumed);
  double fraction = 0;
  if (at < text.size() && text[at] == '.') {
    double scale = 0.1;
    for (++at; at < text.size() && std::isdigit(uint8_t(text[at])); ++at, scale /= 10) fraction += (text[at] - '0') * scale;
  }
  int offsetMinutes = 0;
  if (at < text.size() && (text[at] == '+' || text[at] == '-')) {
    int sign = text[at] == '-' ? -1 : 1;
    int offsetHours = 0, offsetMins = 0;
    if (std::sscanf(text.c_str() + at + 1, "%2d:%2d", &offsetHours, &offsetMins) != 2 &&
        std::sscanf(text.c_str() + at + 1, "%2d%2d", &offsetHours, &offsetMins) < 1) {
      return std::nullopt;
    }
    offsetMinutes = sign * (offsetHours * 60 + offsetMins);
  }
  const double seconds = double(daysFromCivil(year, unsigned(month), unsigned(day))) * 86400 + hour * 3600 +
                         minute * 60 + second + fraction - offsetMinutes * 60;
  return seconds * kMillisPerSecond;
}

std::optional<Location> parseIso6709(const std::string& text) {
  double numbers[3];
  int count = 0;
  const size_t end = std::min(text.find('/'), text.size());
  for (size_t at = 0; at < end && count < 3; ++at) {
    if ((text[at] != '+' && text[at] != '-') || at + 1 >= end || !std::isdigit(uint8_t(text[at + 1]))) continue;
    const double sign = text[at] == '-' ? -1 : 1;
    double value = 0;
    for (++at; at < end && std::isdigit(uint8_t(text[at])); ++at) value = value * 10 + (text[at] - '0');
    if (at + 1 < end && text[at] == '.' && std::isdigit(uint8_t(text[at + 1]))) {
      double scale = 0.1;
      for (++at; at < end && std::isdigit(uint8_t(text[at])); ++at, scale /= 10) value += (text[at] - '0') * scale;
    }
    --at; // the loop's ++at lands on the next sign
    numbers[count++] = sign * value;
  }
  if (count < 2 || !isValidCoordinate(numbers[0], numbers[1])) return std::nullopt;
  Location location{numbers[0], numbers[1], std::nullopt};
  if (count == 3) location.altitude = numbers[2];
  return location;
}

bool isValidCoordinate(double latitude, double longitude) {
  return std::fabs(latitude) <= kMaxLatitude && std::fabs(longitude) <= kMaxLongitude;
}

bool isValidUtf8(const std::string& text) {
  size_t at = 0;
  while (at < text.size()) {
    const uint8_t lead = uint8_t(text[at]);
    if (lead < 0x80) {
      ++at;
      continue;
    }
    const size_t length = (lead & 0xE0) == 0xC0 ? 2 : (lead & 0xF0) == 0xE0 ? 3 : (lead & 0xF8) == 0xF0 ? 4 : 0;
    if (length == 0 || text.size() - at < length) return false;
    uint32_t code = lead & (0x7F >> length);
    for (size_t i = 1; i < length; ++i) {
      const uint8_t next = uint8_t(text[at + i]);
      if ((next & 0xC0) != 0x80) return false;
      code = code << 6 | (next & 0x3F);
    }
    // Reject overlong forms, UTF-16 surrogates and values past the last code point.
    const uint32_t smallest = length == 2 ? 0x80 : length == 3 ? 0x800 : 0x10000;
    if (code < smallest || (code >= 0xD800 && code <= 0xDFFF) || code > 0x10FFFF) return false;
    at += length;
  }
  return true;
}

std::string macRomanToUtf8(const std::string& text) {
  std::string utf8;
  for (const char character : text) {
    const uint8_t byte = uint8_t(character);
    const uint32_t code = byte < 0x80 ? byte : kMacRomanHighHalf[byte - 0x80];
    if (code < 0x80) {
      utf8 += char(code);
    } else if (code < 0x800) {
      utf8 += char(0xC0 | code >> 6);
      utf8 += char(0x80 | (code & 0x3F));
    } else {
      utf8 += char(0xE0 | code >> 12);
      utf8 += char(0x80 | (code >> 6 & 0x3F));
      utf8 += char(0x80 | (code & 0x3F));
    }
  }
  return utf8;
}

} // namespace margelo::nitro::mediameta::isobmff
