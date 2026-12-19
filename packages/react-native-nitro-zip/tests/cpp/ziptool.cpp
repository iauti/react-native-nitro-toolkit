// Command line for tests/zip.test.mjs.
//   ziptool create <source> <destination> <fail|replace>
//   ziptool extract <source> <destination> <fail|replace> <maxByteCount>
//   ziptool fuzz <source> <directory> <rounds>
#include "FileUri.hpp"
#include "ZipError.hpp"
#include "ZipReader.hpp"
#include "ZipWriter.hpp"
#include <fstream>
#include <iostream>
#include <iterator>
#include <random>

namespace fs = std::filesystem;
using namespace margelo::nitro::zip;

static int fuzz(const fs::path& source, const fs::path& directory, int rounds) {
  std::ifstream stream(source, std::ios::binary);
  const std::string original((std::istreambuf_iterator<char>(stream)), {});
  std::mt19937 random(42);
  int rejected = 0;
  for (int round = 0; round < rounds; round++) {
    std::string data = original;
    for (unsigned i = 0; i < 1 + random() % 4; i++) data[random() % data.size()] = static_cast<char>(random());
    if (random() % 8 == 0) data.resize(random() % data.size());
    std::ofstream(directory / "input.zip", std::ios::binary) << data;
    try {
      extractZip(directory / "input.zip", directory / "out", true, 1 << 20);
    } catch (const ZipError&) {
      rejected++;
    } catch (const fs::filesystem_error&) {
      rejected++;
    }
    fs::remove_all(directory / "out");
  }
  std::cout << rejected;
  return 0;
}

int main(int argc, char** argv) {
  std::string command = argc > 4 ? argv[1] : "";
  try {
    if (command == "fuzz") return fuzz(argv[2], argv[3], std::stoi(argv[4]));
    fs::path source = pathFromUri(argv[2]), destination = pathFromUri(argv[3]);
    bool replace = std::string(argv[4]) == "replace";
    if (command == "create") {
      WrittenZip zip = writeZip(source, destination, replace);
      std::cout << zip.entryCount << " " << zip.byteCount;
    } else {
      for (const fs::path& file : extractZip(source, destination, replace, std::stoull(argv[5])).files) {
        std::cout << uriFromPath(file) << "\n";
      }
    }
    return 0;
  } catch (const std::exception& error) {
    std::cerr << error.what();
    return 1;
  }
}
