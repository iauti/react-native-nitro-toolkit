import Foundation

/// Converts between the bytes of a file and the text in JavaScript.
enum TextCoder {
  static func decode(_ data: Data, as encoding: TextEncoding) throws -> String {
    guard let stringEncoding = stringEncoding(encoding) else { return data.base64EncodedString() }
    // Foundation drops the odd last byte of UTF-16 without an error.
    if encoding != .utf8, data.count % 2 != 0 {
      throw FileToolkitError.invalidOperation("file is not valid \(encoding.stringValue) text: odd byte count")
    }
    guard let text = String(data: data, encoding: stringEncoding) else {
      throw FileToolkitError.invalidOperation("file is not valid \(encoding.stringValue) text")
    }
    return text
  }

  static func encode(_ text: String, as encoding: TextEncoding) throws -> Data {
    let data = if let stringEncoding = stringEncoding(encoding) {
      text.data(using: stringEncoding)
    } else {
      Data(base64Encoded: base64Payload(of: text))
    }
    guard let data else {
      throw FileToolkitError.invalidOperation("text is not valid for \(encoding.stringValue)")
    }
    return data
  }

  /// `nil` for base64, which is not a character encoding.
  private static func stringEncoding(_ encoding: TextEncoding) -> String.Encoding? {
    switch encoding {
    case .utf8: return .utf8
    case .utf16le: return .utf16LittleEndian
    case .utf16be: return .utf16BigEndian
    case .base64: return nil
    }
  }

  private static func base64Payload(of text: String) -> String {
    var payload = text[...]
    if text.hasPrefix("data:"), let comma = text.firstIndex(of: ",") {
      payload = text[text.index(after: comma)...]
    }
    return payload.filter { !$0.isWhitespace }
  }
}
