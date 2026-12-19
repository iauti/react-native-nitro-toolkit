#pragma once

#include "HybridZipArchiverSpec.hpp"

namespace margelo::nitro::zip {

class HybridZipArchiver final : public HybridZipArchiverSpec {
public:
  HybridZipArchiver() : HybridObject(TAG) {}

  std::shared_ptr<Promise<CreatedZip>> create(const CreateZipOptions& options) override;
  std::shared_ptr<Promise<ExtractedFiles>> extract(const ExtractZipOptions& options) override;
};

} // namespace margelo::nitro::zip
