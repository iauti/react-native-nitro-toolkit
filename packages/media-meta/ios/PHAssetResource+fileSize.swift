import Photos

extension PHAssetResource {
  private static let fileSizeKey = "fileSize"

  // ponytail: `fileSize` is undocumented KVC, guarded so a removal yields `nil`
  // instead of an NSUnknownKeyException. Switch to the public `dataSize` behind
  // `#available(iOS 27, *)` once the build SDK has it.
  var fileSize: Double? {
    guard responds(to: NSSelectorFromString(Self.fileSizeKey)) else { return nil }
    return (value(forKey: Self.fileSizeKey) as? NSNumber)?.doubleValue
  }
}
