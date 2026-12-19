#include "HybridZipArchiver.hpp"
#include "FileUri.hpp"
#include "ZipError.hpp"
#include "ZipReader.hpp"
#include "ZipWriter.hpp"
#include <filesystem>

namespace margelo::nitro::zip {

/** Gives errors of the C++ filesystem library the code and format of this package. */
template <typename Operation>
static auto withZipErrors(Operation&& operation) {
  try {
    return operation();
  } catch (const std::filesystem::filesystem_error& error) {
    throw ZipError("io", error.what());
  }
}

std::shared_ptr<Promise<CreatedZip>> HybridZipArchiver::create(const CreateZipOptions& options) {
  return Promise<CreatedZip>::async([options] {
    return withZipErrors([&] {
      auto destination = pathFromUri(options.destination);
      WrittenZip zip = writeZip(pathFromUri(options.source), destination, options.collision == CollisionPolicy::REPLACE);
      return CreatedZip(uriFromPath(destination), zip.byteCount, zip.entryCount);
    });
  });
}

std::shared_ptr<Promise<ExtractedFiles>> HybridZipArchiver::extract(const ExtractZipOptions& options) {
  return Promise<ExtractedFiles>::async([options] {
    return withZipErrors([&] {
      ExtractedZip zip = extractZip(pathFromUri(options.source), pathFromUri(options.destination),
                                    options.collision == CollisionPolicy::REPLACE, options.maxByteCount);
      std::vector<std::string> uris;
      uris.reserve(zip.files.size());
      for (const auto& file : zip.files) uris.push_back(uriFromPath(file));
      return ExtractedFiles(uris, zip.byteCount);
    });
  });
}

} // namespace margelo::nitro::zip
