#include "ZipReader.hpp"
#include "Staging.hpp"
#include "ZipError.hpp"
#include "ZipFormat.hpp"
#include <algorithm>
#include <cerrno>
#include <cstring>
#include <fcntl.h>
#include <string>
#include <string_view>
#include <sys/stat.h>
#include <unistd.h>
#include <zlib.h>

namespace fs = std::filesystem;

namespace margelo::nitro::zip {

using namespace format;

namespace {

// The directory of an archive is read into memory. This is enough for about two million files.
constexpr uint64_t MAX_DIRECTORY_SIZE = 256 * 1024 * 1024;

struct Entry {
  std::string name;
  bool isDirectory;
  uint16_t method;
  uint32_t crc;
  uint64_t compressedSize;
  uint64_t size;
  uint64_t offset;
};

[[noreturn]] void invalid(const std::string& detail) {
  throw ZipError("invalid-archive", detail);
}

/** Reads little-endian values and rejects every read past the end. */
class Cursor {
public:
  explicit Cursor(std::string_view data) : _data(data) {}

  uint16_t u16() { return static_cast<uint16_t>(number(2)); }
  uint32_t u32() { return static_cast<uint32_t>(number(4)); }
  uint64_t u64() { return number(8); }
  void skip(size_t count) { bytes(count); }
  bool isEmpty() const { return _data.empty(); }

  std::string_view bytes(size_t count) {
    if (count > _data.size()) invalid("a record is cut off");
    std::string_view result = _data.substr(0, count);
    _data.remove_prefix(count);
    return result;
  }

private:
  uint64_t number(size_t count) {
    uint64_t value = 0;
    std::string_view data = bytes(count);
    for (size_t i = 0; i < count; i++) value |= static_cast<uint64_t>(static_cast<unsigned char>(data[i])) << (8 * i);
    return value;
  }

  std::string_view _data;
};

class Input {
public:
  explicit Input(const fs::path& path) : _file(std::fopen(path.c_str(), "rbe")) {
    struct stat status {};
    if (!_file || fstat(fileno(_file.get()), &status) != 0) {
      if (errno == ENOENT) throw ZipError("not-found", path.string());
      throw ZipError("io", std::string("cannot open the archive: ") + std::strerror(errno));
    }
    if (!S_ISREG(status.st_mode)) invalid("the source is not a file");
    _size = static_cast<uint64_t>(status.st_size);
  }

  uint64_t size() const { return _size; }

  void seek(uint64_t offset) {
    if (offset > _size || fseeko(_file.get(), static_cast<off_t>(offset), SEEK_SET) != 0) {
      invalid("an offset is outside the file");
    }
  }

  void read(void* target, size_t count) {
    if (std::fread(target, 1, count, _file.get()) != count) invalid("the file is cut off");
  }

  std::string readAt(uint64_t offset, uint64_t count) {
    if (offset > _size || count > _size - offset) invalid("a record is outside the file");
    std::string result(static_cast<size_t>(count), '\0');
    seek(offset);
    read(result.data(), result.size());
    return result;
  }

private:
  File _file;
  uint64_t _size = 0;
};

struct Directory {
  uint64_t offset;
  uint64_t size;
  uint64_t count;
};

Directory findDirectory(Input& input) {
  uint64_t tailSize = std::min<uint64_t>(input.size(), END_RECORD_SIZE + MAX_COMMENT_SIZE);
  uint64_t tailOffset = input.size() - tailSize;
  std::string tail = input.readAt(tailOffset, tailSize);

  for (size_t i = tail.size() < END_RECORD_SIZE ? 0 : tail.size() - END_RECORD_SIZE + 1; i-- > 0;) {
    Cursor record(std::string_view(tail).substr(i));
    if (record.u32() != END_RECORD) continue;
    uint16_t disk = record.u16();
    uint16_t directoryDisk = record.u16();
    record.skip(2);
    Directory directory{};
    directory.count = record.u16();
    directory.size = record.u32();
    directory.offset = record.u32();
    if (i + END_RECORD_SIZE + record.u16() != tail.size()) continue; // The signature is inside a comment.

    uint64_t recordOffset = tailOffset + i;
    bool mayBeZip64 = directory.count == MAX_16 || directory.size == MAX_32 || directory.offset == MAX_32;
    if (mayBeZip64 && recordOffset >= END_LOCATOR_64_SIZE) {
      std::string locatorData = input.readAt(recordOffset - END_LOCATOR_64_SIZE, END_LOCATOR_64_SIZE);
      Cursor locator(locatorData);
      if (locator.u32() == END_LOCATOR_64) {
        locator.skip(4);
        std::string data = input.readAt(locator.u64(), END_RECORD_64_SIZE);
        Cursor record64(data);
        if (record64.u32() != END_RECORD_64) invalid("the ZIP64 end record is missing");
        record64.skip(28);
        directory.count = record64.u64();
        directory.size = record64.u64();
        directory.offset = record64.u64();
        return directory;
      }
    }
    if (disk != 0 || directoryDisk != 0) throw ZipError("unsupported", "the archive has more than one part");
    return directory;
  }
  invalid("this is not a ZIP file");
}

bool isUtf8(std::string_view text) {
  for (size_t i = 0; i < text.size();) {
    auto byte = static_cast<unsigned char>(text[i++]);
    int count = byte < 0x80 ? 0 : byte >> 5 == 6 ? 1 : byte >> 4 == 14 ? 2 : byte >> 3 == 30 ? 3 : -1;
    if (count < 0) return false;
    for (; count > 0; count--) {
      if (i >= text.size() || (static_cast<unsigned char>(text[i++]) & 0xc0) != 0x80) return false;
    }
  }
  return true;
}

/** The original encoding of ZIP file names; old Windows tools still write it. */
std::string fromCodePage437(std::string_view text) {
  static constexpr char16_t UPPER_HALF[] =
      u"ÇüéâäàåçêëèïîìÄÅÉæÆôöòûùÿÖÜ¢£¥₧ƒáíóúñÑªº¿⌐¬½¼¡«»░▒▓│┤╡╢╖╕╣║╗╝╜╛┐"
      u"└┴┬├─┼╞╟╚╔╩╦╠═╬╧╨╤╥╙╘╒╓╫╪┘┌█▄▌▐▀αßΓπΣσµτΦΘΩδ∞φε∩≡±≥≤⌠⌡÷≈°∙·√ⁿ²■\u00a0";
  static_assert(std::size(UPPER_HALF) == 128 + 1);
  std::string result;
  for (char c : text) {
    auto byte = static_cast<unsigned char>(c);
    char16_t code = byte < 0x80 ? byte : UPPER_HALF[byte - 0x80];
    if (code < 0x80) {
      result += static_cast<char>(code);
    } else if (code < 0x800) {
      result += static_cast<char>(0xc0 | code >> 6);
      result += static_cast<char>(0x80 | (code & 0x3f));
    } else {
      result += static_cast<char>(0xe0 | code >> 12);
      result += static_cast<char>(0x80 | (code >> 6 & 0x3f));
      result += static_cast<char>(0x80 | (code & 0x3f));
    }
  }
  return result;
}

/** Returns a relative path without `.` and empty parts. Rejects names that leave the destination. */
std::string safeName(std::string_view rawName) {
  std::string name = isUtf8(rawName) ? std::string(rawName) : fromCodePage437(rawName);
  std::replace(name.begin(), name.end(), '\\', '/'); // Some Windows tools write backslashes.
  if (name.starts_with('/') || name.find('\0') != std::string::npos) invalid("unsafe entry name");

  std::string result;
  for (size_t start = 0; start <= name.size();) {
    size_t end = std::min(name.find('/', start), name.size());
    std::string part = name.substr(start, end - start);
    start = end + 1;
    if (part.empty() || part == ".") continue;
    if (part == "..") invalid("unsafe entry name");
    if (!result.empty()) result += '/';
    result += part;
  }
  return result;
}

void readZip64Sizes(std::string_view extraData, Entry& entry) {
  Cursor extra(extraData);
  while (!extra.isEmpty()) {
    uint16_t id = extra.u16();
    Cursor field(extra.bytes(extra.u16()));
    if (id != EXTRA_ZIP64) continue;
    if (entry.size == MAX_32) entry.size = field.u64();
    if (entry.compressedSize == MAX_32) entry.compressedSize = field.u64();
    if (entry.offset == MAX_32) entry.offset = field.u64();
    return;
  }
}

std::vector<Entry> readEntries(Input& input) {
  Directory directory = findDirectory(input);
  if (directory.size > MAX_DIRECTORY_SIZE) throw ZipError("limit-exceeded", "the archive has too many files");
  std::string data = input.readAt(directory.offset, directory.size);
  if (directory.count > data.size() / CENTRAL_HEADER_SIZE) invalid("the number of entries is wrong");

  std::vector<Entry> entries;
  entries.reserve(static_cast<size_t>(directory.count));
  Cursor cursor(data);
  for (uint64_t i = 0; i < directory.count; i++) {
    if (cursor.u32() != CENTRAL_HEADER) invalid("a directory entry is damaged");
    uint16_t madeBy = cursor.u16();
    cursor.skip(2);
    uint16_t flags = cursor.u16();
    Entry entry{};
    entry.method = cursor.u16();
    cursor.skip(4);
    entry.crc = cursor.u32();
    entry.compressedSize = cursor.u32();
    entry.size = cursor.u32();
    uint16_t nameSize = cursor.u16();
    uint16_t extraSize = cursor.u16();
    uint16_t commentSize = cursor.u16();
    cursor.skip(4);
    uint32_t attributes = cursor.u32();
    entry.offset = cursor.u32();
    std::string_view name = cursor.bytes(nameSize);
    readZip64Sizes(cursor.bytes(extraSize), entry);
    cursor.skip(commentSize);

    bool isFromUnix = madeBy >> 8 == 3 || madeBy >> 8 == 19;
    if (isFromUnix && S_ISLNK(attributes >> 16)) throw ZipError("unsupported", "the archive has symbolic links");
    if (flags & FLAG_ENCRYPTED) throw ZipError("unsupported", "the archive is encrypted");
    if (entry.method != METHOD_STORE && entry.method != METHOD_DEFLATE) {
      throw ZipError("unsupported", "compression method " + std::to_string(entry.method));
    }
    entry.isDirectory = name.ends_with('/') || name.ends_with('\\');
    entry.name = safeName(name);
    if (entry.name.empty()) {
      if (entry.isDirectory) continue; // "./" is the destination itself.
      invalid("an entry has no name");
    }
    entries.push_back(std::move(entry));
  }
  return entries;
}

struct Inflater {
  z_stream stream{};
  Inflater() {
    if (inflateInit2(&stream, -MAX_WBITS) != Z_OK) throw ZipError("io", "cannot start the decompressor");
  }
  ~Inflater() { inflateEnd(&stream); }
};

class Output {
public:
  Output(const fs::path& path, const Entry& entry) : _entry(entry) {
    int descriptor = open(path.c_str(), O_CREAT | O_EXCL | O_WRONLY | O_CLOEXEC, 0644);
    if (descriptor < 0) {
      if (errno == EEXIST) invalid("two entries have the name " + entry.name);
      fail();
    }
    _file.reset(fdopen(descriptor, "wb"));
    if (!_file) {
      close(descriptor);
      fail();
    }
  }

  void write(const unsigned char* data, size_t count) {
    if (count > _entry.size - _written) invalid(_entry.name + " is larger than its header says");
    if (std::fwrite(data, 1, count, _file.get()) != count) fail();
    _crc = static_cast<uint32_t>(crc32(_crc, data, static_cast<uInt>(count)));
    _written += count;
  }

  void finish() {
    if (std::fclose(_file.release()) != 0) fail();
    if (_written != _entry.size || _crc != _entry.crc) invalid(_entry.name + " is damaged");
  }

private:
  [[noreturn]] void fail() const {
    throw ZipError("io", "cannot write " + _entry.name + ": " + std::strerror(errno));
  }

  const Entry& _entry;
  File _file;
  uint64_t _written = 0;
  uint32_t _crc = 0;
};

void extractEntry(Input& input, const Entry& entry, const fs::path& target) {
  std::string headerData = input.readAt(entry.offset, LOCAL_HEADER_SIZE);
  Cursor header(headerData);
  if (header.u32() != LOCAL_HEADER) invalid("the header of " + entry.name + " is missing");
  header.skip(22);
  uint64_t nameSize = header.u16();
  uint64_t dataOffset = entry.offset + LOCAL_HEADER_SIZE + nameSize + header.u16();
  if (dataOffset > input.size() || entry.compressedSize > input.size() - dataOffset) {
    invalid(entry.name + " is cut off");
  }
  input.seek(dataOffset);

  Output output(target, entry);
  std::vector<unsigned char> in(BUFFER_SIZE), out(BUFFER_SIZE);
  uint64_t remaining = entry.compressedSize;
  auto readNext = [&] {
    auto count = static_cast<size_t>(std::min<uint64_t>(in.size(), remaining));
    input.read(in.data(), count);
    remaining -= count;
    return count;
  };

  if (entry.method == METHOD_STORE) {
    while (remaining > 0) {
      size_t count = readNext();
      output.write(in.data(), count);
    }
  } else {
    Inflater inflater;
    z_stream& stream = inflater.stream;
    for (int result = Z_OK; result != Z_STREAM_END;) {
      if (stream.avail_in == 0 && remaining > 0) {
        stream.avail_in = static_cast<uInt>(readNext());
        stream.next_in = in.data();
      }
      stream.next_out = out.data();
      stream.avail_out = static_cast<uInt>(out.size());
      result = inflate(&stream, Z_NO_FLUSH);
      // Z_BUF_ERROR: the data ends before the stream does.
      if (result != Z_OK && result != Z_STREAM_END) invalid(entry.name + " is damaged");
      output.write(out.data(), out.size() - stream.avail_out);
    }
  }
  output.finish();
}

void install(const std::vector<Entry>& entries, const fs::path& staged, const fs::path& destination, bool replace) {
  if (!entryExists(destination)) {
    fs::rename(staged, destination);
    return;
  }
  if (!fs::is_directory(destination)) throw ZipError("already-exists", destination.string());
  for (const Entry& entry : entries) {
    fs::path target = destination / entry.name;
    if (entry.isDirectory || !entryExists(target)) continue;
    if (!replace || fs::is_directory(target)) throw ZipError("already-exists", target.string());
  }
  for (const Entry& entry : entries) {
    fs::path target = destination / entry.name;
    fs::create_directories(entry.isDirectory ? target : target.parent_path());
    if (!entry.isDirectory) installFile(staged / entry.name, target, replace);
  }
}

} // namespace

ExtractedZip extractZip(const fs::path& source, const fs::path& destination, bool replace, uint64_t maxByteCount) {
  Input input(source);
  std::vector<Entry> entries = readEntries(input);

  ExtractedZip result{};
  for (const Entry& entry : entries) {
    if (entry.size > maxByteCount - result.byteCount) {
      throw ZipError("limit-exceeded", "the content is larger than maxByteCount");
    }
    result.byteCount += entry.size;
  }

  fs::create_directories(destination.parent_path());
  Staging staging(destination);
  fs::create_directory(staging.path);
  for (const Entry& entry : entries) {
    fs::path target = staging.path / entry.name;
    if (entry.isDirectory) {
      fs::create_directories(target);
    } else {
      fs::create_directories(target.parent_path());
      extractEntry(input, entry, target);
      result.files.push_back(destination / entry.name);
    }
  }
  install(entries, staging.path, destination, replace);
  return result;
}

} // namespace margelo::nitro::zip
