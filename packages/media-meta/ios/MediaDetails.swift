import Foundation

/// What a header reader found; combined with ``FileAttributes`` into a `MediaInfo`.
struct MediaDetails {
  var kind: MediaKind = .unknown
  var capturedAt: Date?
  var location: GeoLocation?
  var durationMs: Double?
  var bitRate: Double?
  var image: ImageInfo?
  var video: VideoTrackInfo?
  var audio: AudioTrackInfo?
  var tags = MediaTags(title: nil, artist: nil, album: nil, make: nil, model: nil, software: nil)

  static let unknown = MediaDetails()
}
