import Foundation
import NitroModules

final class HybridVideoCompressor: HybridVideoCompressorSpec {
  func createCompression(options: CompressionOptions) throws -> any HybridVideoCompressionSpec {
    let source = try options.sourceUri.fileURL(role: "sourceUri")
    let output = try options.outputUri.map { try $0.fileURL(role: "outputUri") }
      ?? FileManager.default.temporaryDirectory
        .appendingPathComponent("nitro-video", isDirectory: true)
        .appendingPathComponent("\(UUID().uuidString).mp4")
    let transcoder = AssetTranscoder(
      source: source,
      output: output,
      maxSize: try options.maxSize.map { try Self.positiveInt($0, name: "maxSize") },
      bitRate: try Self.positiveInt(options.bitRate, name: "bitRate")
    )
    return HybridVideoCompression(transcoder: transcoder)
  }

  private static func positiveInt(_ value: Double, name: String) throws -> Int {
    guard value.isFinite, value >= 1, value <= Double(Int32.max) else {
      throw VideoError.invalidOptions("\(name) must be a positive number, got \(value)")
    }
    return Int(value)
  }
}
