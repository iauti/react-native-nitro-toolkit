import CoreMedia

extension FourCharCode {
  /// The four ASCII characters of a codec code, such as `hvc1` or `aac `.
  var fourCCString: String {
    let bytes = [24, 16, 8, 0].map { UInt8((self >> $0) & 0xFF) }
    return String(bytes: bytes, encoding: .ascii) ?? String(self)
  }
}
