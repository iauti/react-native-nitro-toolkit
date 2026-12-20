#include "ZipWriter.hpp"
#include "Staging.hpp"
#include "ZipError.hpp"
#include "ZipFormat.hpp"
#include <algorithm>
#include <cerrno>
#include <cstring>
#include <ctime>
#include <string>
#include <sys/stat.h>
#include <vector>
#include <zlib.h>

namespace fs = std::filesystem;

namespace margelo::nitro::zip {

using namespace format;

namespace {

// Deflate can make data slightly larger. Files above this size get 64-bit sizes from the start.
constexpr uint64_t ZIP64_FILE_SIZE = 0xf0000000;

struct Item {
  fs::path path;
  std::string name;
};

struct Entry {
  std::string name;
  uint16_t method = METHOD_STORE;
  uint16_t time = 0;
  uint16_t date = 0;
  uint32_t crc = 0;
  uint32_t attributes = 0;
  uint64_t compressedSize = 0;
  uint64_t size = 0;
  uint64_t offset = 0;
  bool isZip64 = false;
};

class Bytes {
public:
  Bytes& u16(uint64_t value) { return append(value, 2); }
  Bytes& u32(uint64_t value) { return append(value, 4); }
  Bytes& u64(uint64_t value) { return append(value, 8); }
  Bytes& text(const std::string& value) {
    data += value;
    return *this;
  }
  std::string data;

private:
  Bytes& append(uint64_t value, int count) {
    for (int i = 0; i < count; i++) data += static_cast<char>(value >> (8 * i) & 0xff);
    return *this;
  }
};

uint32_t clamp32(uint64_t value) {
  return static_cast<uint32_t>(std::min<uint64_t>(value, MAX_32));
}

struct Deflater {
  z_stream stream{};
  Deflater() {
    if (deflateInit2(&stream, Z_DEFAULT_COMPRESSION, Z_DEFLATED, -MAX_WBITS, 8, Z_DEFAULT_STRATEGY) != Z_OK) {
      throw ZipError("io", "cannot start the compressor");
    }
  }
  ~Deflater() { deflateEnd(&stream); }
};

class Writer {
public:
  explicit Writer(const fs::path& path) : _file(std::fopen(path.c_str(), "wbxe")) {
    if (!_file) fail("cannot create the archive");
  }

  void add(const Item& item) {
    struct stat status {};
    if (stat(item.path.c_str(), &status) != 0) fail("cannot read " + item.name);

    Entry entry;
    entry.name = item.name;
    entry.offset = _position;
    entry.attributes = static_cast<uint32_t>(status.st_mode) << 16;
    setTime(entry, status.st_mtime);
    if (S_ISDIR(status.st_mode)) {
      entry.name += '/';
      entry.attributes |= 0x10;
    }
    if (entry.name.size() > MAX_16) throw ZipError("unsupported", "a file name is too long");

    auto size = static_cast<uint64_t>(status.st_size);
    if (S_ISREG(status.st_mode) && size > 0) {
      entry.method = METHOD_DEFLATE;
      entry.isZip64 = size >= ZIP64_FILE_SIZE;
      write(localHeader(entry));
      compress(item, size, entry);
      // The sizes and the checksum are known only now.
      uint64_t end = _position;
      seek(entry.offset);
      write(localHeader(entry));
      seek(end);
    } else {
      write(localHeader(entry));
    }
    _entries.push_back(std::move(entry));
  }

  WrittenZip finish() {
    uint64_t start = _position;
    for (const Entry& entry : _entries) write(centralHeader(entry));
    uint64_t size = _position - start;
    uint64_t count = _entries.size();

    if (count >= MAX_16 || size >= MAX_32 || start >= MAX_32) {
      uint64_t recordOffset = _position;
      write(Bytes()
                .u32(END_RECORD_64).u64(END_RECORD_64_SIZE - 12)
                .u16(MADE_BY_UNIX).u16(VERSION_ZIP64)
                .u32(0).u32(0)
                .u64(count).u64(count).u64(size).u64(start));
      write(Bytes().u32(END_LOCATOR_64).u32(0).u64(recordOffset).u32(1));
    }
    uint64_t shortCount = std::min<uint64_t>(count, MAX_16);
    write(Bytes()
              .u32(END_RECORD).u16(0).u16(0)
              .u16(shortCount).u16(shortCount)
              .u32(clamp32(size)).u32(clamp32(start)).u16(0));

    if (std::fclose(_file.release()) != 0) fail("cannot write the archive");
    return {_position, count};
  }

private:
  void compress(const Item& item, uint64_t size, Entry& entry) {
    File input(std::fopen(item.path.c_str(), "rbe"));
    if (!input) fail("cannot read " + item.name);

    Deflater deflater;
    z_stream& stream = deflater.stream;
    std::vector<unsigned char> in(BUFFER_SIZE), out(BUFFER_SIZE);
    uint64_t start = _position;
    int result = Z_OK;
    while (result != Z_STREAM_END) {
      // A file that grows during the read is cut at the size it had at the start.
      size_t wanted = static_cast<size_t>(std::min<uint64_t>(in.size(), size - entry.size));
      size_t count = std::fread(in.data(), 1, wanted, input.get());
      if (count < wanted && std::ferror(input.get())) fail("cannot read " + item.name);
      entry.size += count;
      entry.crc = static_cast<uint32_t>(crc32(entry.crc, in.data(), static_cast<uInt>(count)));
      bool isLast = count < wanted || entry.size == size;

      stream.next_in = in.data();
      stream.avail_in = static_cast<uInt>(count);
      do {
        stream.next_out = out.data();
        stream.avail_out = static_cast<uInt>(out.size());
        result = deflate(&stream, isLast ? Z_FINISH : Z_NO_FLUSH);
        if (result == Z_STREAM_ERROR) throw ZipError("io", "cannot compress " + item.name);
        write(out.data(), out.size() - stream.avail_out);
      } while (stream.avail_out == 0);
    }
    entry.compressedSize = _position - start;
  }

  static Bytes localHeader(const Entry& entry) {
    Bytes bytes;
    bytes.u32(LOCAL_HEADER).u16(entry.isZip64 ? VERSION_ZIP64 : VERSION_DEFAULT)
        .u16(FLAG_UTF8).u16(entry.method).u16(entry.time).u16(entry.date).u32(entry.crc)
        .u32(entry.isZip64 ? MAX_32 : entry.compressedSize)
        .u32(entry.isZip64 ? MAX_32 : entry.size)
        .u16(entry.name.size()).u16(entry.isZip64 ? 20 : 0).text(entry.name);
    if (entry.isZip64) bytes.u16(EXTRA_ZIP64).u16(16).u64(entry.size).u64(entry.compressedSize);
    return bytes;
  }

  static Bytes centralHeader(const Entry& entry) {
    Bytes extra;
    if (entry.size >= MAX_32) extra.u64(entry.size);
    if (entry.compressedSize >= MAX_32) extra.u64(entry.compressedSize);
    if (entry.offset >= MAX_32) extra.u64(entry.offset);
    bool isZip64 = entry.isZip64 || !extra.data.empty();

    Bytes bytes;
    bytes.u32(CENTRAL_HEADER).u16(MADE_BY_UNIX).u16(isZip64 ? VERSION_ZIP64 : VERSION_DEFAULT)
        .u16(FLAG_UTF8).u16(entry.method).u16(entry.time).u16(entry.date).u32(entry.crc)
        .u32(clamp32(entry.compressedSize)).u32(clamp32(entry.size))
        .u16(entry.name.size()).u16(extra.data.empty() ? 0 : extra.data.size() + 4)
        .u16(0).u16(0).u16(0).u32(entry.attributes).u32(clamp32(entry.offset)).text(entry.name);
    if (!extra.data.empty()) bytes.u16(EXTRA_ZIP64).u16(extra.data.size()).text(extra.data);
    return bytes;
  }

  /** ZIP stores local time, with a range from 1980 to 2107. */
  static void setTime(Entry& entry, time_t seconds) {
    std::tm time{};
    localtime_r(&seconds, &time);
    int year = std::clamp(time.tm_year - 80, 0, 127);
    entry.date = static_cast<uint16_t>(year << 9 | (time.tm_mon + 1) << 5 | time.tm_mday);
    entry.time = static_cast<uint16_t>(time.tm_hour << 11 | time.tm_min << 5 | time.tm_sec / 2);
  }

  void seek(uint64_t position) {
    if (fseeko(_file.get(), static_cast<off_t>(position), SEEK_SET) != 0) fail("cannot write the archive");
    _position = position;
  }

  void write(const Bytes& bytes) { write(bytes.data.data(), bytes.data.size()); }

  void write(const void* data, size_t size) {
    if (std::fwrite(data, 1, size, _file.get()) != size) fail("cannot write the archive");
    _position += size;
  }

  [[noreturn]] static void fail(const std::string& detail) {
    throw ZipError("io", detail + ": " + std::strerror(errno));
  }

  File _file;
  uint64_t _position = 0;
  std::vector<Entry> _entries;
};

std::vector<Item> collect(const fs::path& source, const fs::path& destination) {
  if (!fs::exists(source)) throw ZipError("not-found", source.string());
  if (!fs::is_directory(source)) return {{source, source.filename().string()}};

  std::vector<Item> items;
  for (const auto& entry : fs::recursive_directory_iterator(source)) {
    bool isArchived = !entry.is_symlink() && (entry.is_directory() || entry.is_regular_file());
    // The archive that this call replaces can be inside the source directory.
    if (!isArchived || entry.path() == destination) continue;
    items.push_back({entry.path(), entry.path().lexically_relative(source).generic_string()});
  }
  std::sort(items.begin(), items.end(), [](const Item& a, const Item& b) { return a.name < b.name; });
  return items;
}

} // namespace

WrittenZip writeZip(const fs::path& source, const fs::path& destination, bool replace) {
  if (!replace && entryExists(destination)) throw ZipError("already-exists", destination.string());
  std::vector<Item> items = collect(source, destination);

  fs::create_directories(destination.parent_path());
  Staging staging(destination);
  Writer writer(staging.path);
  for (const Item& item : items) writer.add(item);
  WrittenZip result = writer.finish();
  installFile(staging.path, destination, replace);
  return result;
}

} // namespace margelo::nitro::zip
