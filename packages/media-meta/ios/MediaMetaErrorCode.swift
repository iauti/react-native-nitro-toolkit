/// Error codes shared with Android and the TS `MediaMetaErrorCode` type.
enum MediaMetaErrorCode: String {
  case invalidUri = "invalid-uri"
  case notFound = "not-found"
  case permission
  case unreadable
}
