import AVFoundation

/// One track: where the reader decodes it, and where the writer encodes it.
final class Pump {
  let output: AVAssetReaderTrackOutput
  let input: AVAssetWriterInput

  init(output: AVAssetReaderTrackOutput, input: AVAssetWriterInput) {
    output.alwaysCopiesSampleData = false
    input.expectsMediaDataInRealTime = false
    self.output = output
    self.input = input
  }
}
