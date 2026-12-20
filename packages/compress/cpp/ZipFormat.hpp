#pragma once

#include <cstdint>
#include <cstdio>
#include <memory>
#include <string>

// Constants of the ZIP file format (PKWARE APPNOTE.TXT 6.3).
namespace margelo::nitro::zip::format {

constexpr uint32_t LOCAL_HEADER = 0x04034b50;
constexpr uint32_t CENTRAL_HEADER = 0x02014b50;
constexpr uint32_t END_RECORD = 0x06054b50;
constexpr uint32_t END_RECORD_64 = 0x06064b50;
constexpr uint32_t END_LOCATOR_64 = 0x07064b50;

constexpr size_t LOCAL_HEADER_SIZE = 30;
constexpr size_t CENTRAL_HEADER_SIZE = 46;
constexpr size_t END_RECORD_SIZE = 22;
constexpr size_t END_RECORD_64_SIZE = 56;
constexpr size_t END_LOCATOR_64_SIZE = 20;
constexpr size_t MAX_COMMENT_SIZE = 0xffff;

constexpr uint16_t EXTRA_ZIP64 = 0x0001;
constexpr uint16_t FLAG_ENCRYPTED = 0x0001;
constexpr uint16_t FLAG_UTF8 = 0x0800;
constexpr uint16_t METHOD_STORE = 0;
constexpr uint16_t METHOD_DEFLATE = 8;
constexpr uint16_t VERSION_DEFAULT = 20;
constexpr uint16_t VERSION_ZIP64 = 45;
constexpr uint16_t MADE_BY_UNIX = 3 << 8 | VERSION_ZIP64;

constexpr uint16_t MAX_16 = 0xffff;
constexpr uint32_t MAX_32 = 0xffffffff;

constexpr size_t BUFFER_SIZE = 128 * 1024;

struct CloseFile {
  void operator()(std::FILE* file) const { std::fclose(file); }
};
using File = std::unique_ptr<std::FILE, CloseFile>;

} // namespace margelo::nitro::zip::format
