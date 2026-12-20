#include "Staging.hpp"
#include "ZipError.hpp"
#include <cerrno>
#include <cstring>
#include <fcntl.h>
#include <random>
#include <unistd.h>

namespace fs = std::filesystem;

namespace margelo::nitro::zip {

static fs::path uniqueSibling(const fs::path& destination) {
  std::random_device random;
  std::string suffix = std::to_string(random()) + std::to_string(random());
  return destination.parent_path() / (".nitro-zip-" + suffix + ".tmp");
}

Staging::Staging(const fs::path& destination) : path(uniqueSibling(destination)) {}

Staging::~Staging() {
  std::error_code ignored;
  fs::remove_all(path, ignored);
}

void installFile(const fs::path& staged, const fs::path& destination, bool replace) {
  if (!replace) {
    // Android does not let apps create hard links, so an exclusive create claims the name first.
    int descriptor = open(destination.c_str(), O_CREAT | O_EXCL | O_WRONLY | O_CLOEXEC, 0644);
    if (descriptor < 0) {
      if (errno == EEXIST) throw ZipError("already-exists", destination.string());
      throw ZipError("io", std::string("cannot create the destination: ") + std::strerror(errno));
    }
    close(descriptor);
  }
  std::error_code error;
  fs::rename(staged, destination, error);
  if (error) {
    std::error_code ignored;
    if (!replace) fs::remove(destination, ignored);
    throw ZipError("io", "cannot move the result into place: " + error.message());
  }
}

bool entryExists(const fs::path& path) {
  std::error_code ignored;
  return fs::symlink_status(path, ignored).type() > fs::file_type::not_found;
}

} // namespace margelo::nitro::zip
