#pragma once

#include <stdexcept>
#include <string>

namespace margelo::nitro::zip {

/** The code is one of `ZipErrorCode` in src/errors.ts. */
class ZipError : public std::runtime_error {
public:
  ZipError(const std::string& code, const std::string& detail)
      : std::runtime_error("[zip/" + code + "] " + detail) {}
};

} // namespace margelo::nitro::zip
