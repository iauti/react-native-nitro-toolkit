#include "FileUri.hpp"
#include "ZipError.hpp"
#include <string_view>

namespace margelo::nitro::zip {

namespace {

constexpr std::string_view SCHEME = "file://";
constexpr std::string_view UNESCAPED = "-._~!$&'()*+,;=:@/";

int hexValue(char c) {
  if (c >= '0' && c <= '9') return c - '0';
  if (c >= 'a' && c <= 'f') return c - 'a' + 10;
  if (c >= 'A' && c <= 'F') return c - 'A' + 10;
  return -1;
}

std::string decodePercent(std::string_view text) {
  std::string result;
  result.reserve(text.size());
  for (size_t i = 0; i < text.size(); i++) {
    if (text[i] != '%') {
      result += text[i];
      continue;
    }
    int high = i + 2 < text.size() ? hexValue(text[i + 1]) : -1;
    int low = i + 2 < text.size() ? hexValue(text[i + 2]) : -1;
    if (high < 0 || low < 0) throw ZipError("invalid-uri", "malformed percent escape");
    result += static_cast<char>(high << 4 | low);
    i += 2;
  }
  return result;
}

} // namespace

std::filesystem::path pathFromUri(const std::string& uri) {
  std::string path = uri.starts_with(SCHEME) ? decodePercent(std::string_view(uri).substr(SCHEME.size())) : uri;
  if (!path.starts_with('/') || path.find('\0') != std::string::npos) {
    throw ZipError("invalid-uri", "expected a file:// URI or an absolute path");
  }
  while (path.size() > 1 && path.ends_with('/')) path.pop_back();
  return path;
}

std::string uriFromPath(const std::filesystem::path& path) {
  constexpr char HEX[] = "0123456789ABCDEF";
  std::string result(SCHEME);
  for (char c : path.string()) {
    auto byte = static_cast<unsigned char>(c);
    bool isAlphanumeric = (c >= '0' && c <= '9') || (c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z');
    if (isAlphanumeric || UNESCAPED.find(c) != std::string_view::npos) {
      result += c;
    } else {
      result += '%';
      result += HEX[byte >> 4];
      result += HEX[byte & 15];
    }
  }
  return result;
}

} // namespace margelo::nitro::zip
