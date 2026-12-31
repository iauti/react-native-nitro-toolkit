import AVFoundation
import NitroModules

extension Error {
  /// Maps an AVFoundation error to the package's codes.
  func videoError() -> RuntimeError {
    if let error = self as? RuntimeError { return error }
    let nsError = self as NSError
    let detail = "\(nsError.localizedDescription) (\(nsError.domain) \(nsError.code))"
    guard nsError.domain == AVFoundationErrorDomain else { return VideoError.failed(detail) }
    // A truncated file reads past its end: invalidSampleCursor (-11880) or failedToLoadSampleData
    // (-11881). Raw values, because the names exist only from iOS 16.
    if nsError.code == -11880 || nsError.code == -11881 { return VideoError.unsupported(detail) }
    switch AVError.Code(rawValue: nsError.code) {
    // A damaged or empty file is `fileFailedToParse` (-11829).
    case .fileFormatNotRecognized, .fileFailedToParse, .decoderNotFound, .decoderTemporarilyUnavailable,
         .formatUnsupported, .contentIsUnavailable, .failedToParse:
      return VideoError.unsupported(detail)
    case .noLongerPlayable:
      return VideoError.notFound(detail)
    default:
      return VideoError.failed(detail)
    }
  }
}
