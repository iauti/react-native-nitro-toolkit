import AVFoundation

/// The AAC encoding of the audio track: mono or stereo, at most 48 kHz.
struct AudioTrackPlan {
  let pump: Pump

  static func load(_ track: AVAssetTrack) async throws -> AudioTrackPlan {
    let descriptions = try await track.load(.formatDescriptions)
    let format = descriptions.first.flatMap { CMAudioFormatDescriptionGetStreamBasicDescription($0)?.pointee }
    let channels = min(2, max(1, Int(format?.mChannelsPerFrame ?? 2)))
    let sampleRate = min(48_000, max(8_000, format?.mSampleRate ?? 44_100))
    // The reader decodes, downmixes and resamples to what the AAC encoder takes.
    let output = AVAssetReaderTrackOutput(track: track, outputSettings: [
      AVFormatIDKey: kAudioFormatLinearPCM,
      AVNumberOfChannelsKey: channels,
      AVSampleRateKey: sampleRate,
    ])
    let input = AVAssetWriterInput(mediaType: .audio, outputSettings: [
      AVFormatIDKey: kAudioFormatMPEG4AAC,
      AVNumberOfChannelsKey: channels,
      AVSampleRateKey: sampleRate,
      AVEncoderBitRateKey: channels == 1 ? 64_000 : 128_000,
    ])
    return AudioTrackPlan(pump: Pump(output: output, input: input))
  }
}
