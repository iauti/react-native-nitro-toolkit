import AVFoundation

/// Reads a video with AVAssetReader and writes H.264 and AAC in MP4 with AVAssetWriter.
/// All reader and writer calls run on `queue`, so a cancel never races a sample append.
final class AssetTranscoder: @unchecked Sendable {
  private let source: URL
  private let output: URL
  private let maxSize: Int?
  private let bitRate: Int
  private let queue = DispatchQueue(label: "NitroVideo.transcoder", qos: .userInitiated)
  private var reader: AVAssetReader?
  private var writer: AVAssetWriter?
  private var cancelled = false
  /// Set while samples are copied; `complete` calls it once.
  private var completion: ((Result<Void, Error>) -> Void)?

  init(source: URL, output: URL, maxSize: Int?, bitRate: Int) {
    self.source = source
    self.output = output
    self.maxSize = maxSize
    self.bitRate = bitRate
  }

  func cancel() {
    queue.async {
      // After the run ended, there is nothing to stop, and the finished file must stay.
      guard self.completion != nil || self.writer == nil else { return }
      self.cancelled = true
      self.reader?.cancelReading()
      self.writer?.cancelWriting()
      // A cancelled writer may never ask for data again, so the copy loop cannot end it.
      self.complete(.failure(VideoError.cancelled))
    }
  }

  /// Runs on `queue`.
  private func complete(_ result: Result<Void, Error>) {
    let pending = completion
    completion = nil
    pending?(result)
  }

  func run(onProgress: @escaping (Double) -> Void) async throws -> CompressedVideo {
    do {
      return try await transcodeFile(onProgress: onProgress)
    } catch {
      throw error.videoError()
    }
  }

  private func transcodeFile(onProgress: @escaping (Double) -> Void) async throws -> CompressedVideo {
    guard FileManager.default.fileExists(atPath: source.path) else {
      throw VideoError.notFound("\(source.path) does not exist")
    }
    let asset = AVURLAsset(url: source)
    let videoTrack = try await asset.loadTracks(withMediaType: .video).first
    let audioTrack = try await asset.loadTracks(withMediaType: .audio).first
    guard videoTrack != nil || audioTrack != nil else {
      throw VideoError.unsupported("\(source.lastPathComponent) has no audio or video track")
    }
    let duration = try await asset.load(.duration)
    var video: VideoTrackPlan?
    if let videoTrack { video = try await VideoTrackPlan.load(videoTrack, maxSize: maxSize, bitRate: bitRate) }
    var audio: AudioTrackPlan?
    if let audioTrack { audio = try await AudioTrackPlan.load(audioTrack) }

    try? FileManager.default.removeItem(at: output)
    try FileManager.default.createDirectory(at: output.deletingLastPathComponent(), withIntermediateDirectories: true)

    do {
      try await transcode(asset: asset, video: video, audio: audio, duration: duration, onProgress: onProgress)
    } catch {
      try? FileManager.default.removeItem(at: output)
      throw error
    }
    let byteCount = (try FileManager.default.attributesOfItem(atPath: output.path)[.size] as? NSNumber)?.doubleValue ?? 0
    return CompressedVideo(
      uri: output.absoluteString,
      byteCount: byteCount,
      width: Double(video?.displayWidth ?? 0),
      height: Double(video?.displayHeight ?? 0),
      durationMs: duration.seconds.isFinite ? duration.seconds * 1000 : 0
    )
  }

  private func transcode(
    asset: AVAsset, video: VideoTrackPlan?, audio: AudioTrackPlan?, duration: CMTime,
    onProgress: @escaping (Double) -> Void
  ) async throws {
    try await withCheckedThrowingContinuation { (continuation: CheckedContinuation<Void, Error>) in
      queue.async {
        do {
          let pumps = try self.start(asset: asset, video: video, audio: audio)
          self.completion = { continuation.resume(with: $0) }
          self.pump(pumps, duration: duration, onProgress: onProgress)
        } catch {
          continuation.resume(throwing: error.videoError())
        }
      }
    }
  }

  /// Runs on `queue`.
  private func start(asset: AVAsset, video: VideoTrackPlan?, audio: AudioTrackPlan?) throws -> [Pump] {
    if cancelled { throw VideoError.cancelled }
    let reader = try AVAssetReader(asset: asset)
    let writer = try AVAssetWriter(outputURL: output, fileType: .mp4)
    // The moov box goes first, so a player can start before the whole file is there.
    writer.shouldOptimizeForNetworkUse = true
    var pumps: [Pump] = []
    for plan in [video?.pump, audio?.pump].compactMap({ $0 }) {
      guard reader.canAdd(plan.output), writer.canAdd(plan.input) else {
        throw VideoError.unsupported("cannot read or write the \(plan.input.mediaType.rawValue) track")
      }
      reader.add(plan.output)
      writer.add(plan.input)
      pumps.append(plan)
    }
    guard writer.startWriting() else { throw (writer.error ?? VideoError.failed("cannot start writing")).videoError() }
    guard reader.startReading() else {
      writer.cancelWriting()
      throw (reader.error ?? VideoError.failed("cannot start reading")).videoError()
    }
    writer.startSession(atSourceTime: .zero)
    self.reader = reader
    self.writer = writer
    return pumps
  }

  /// Copies samples from the reader to the writer on `queue` until every track ends.
  private func pump(_ pumps: [Pump], duration: CMTime, onProgress: @escaping (Double) -> Void) {
    let group = DispatchGroup()
    let seconds = duration.seconds
    var lastReport = Date.distantPast
    for pump in pumps {
      group.enter()
      var finished = false
      pump.input.requestMediaDataWhenReady(on: queue) {
        while !finished && pump.input.isReadyForMoreMediaData {
          if self.completion == nil { return }
          guard self.reader?.status == .reading, let sample = pump.output.copyNextSampleBuffer() else {
            finished = true
            pump.input.markAsFinished()
            group.leave()
            return
          }
          if !pump.input.append(sample) {
            finished = true
            self.reader?.cancelReading()
            group.leave()
            return
          }
          // Progress follows the video track, or the audio track when there is no video.
          if pump === pumps.first, seconds > 0, Date().timeIntervalSince(lastReport) >= 0.1 {
            lastReport = Date()
            onProgress(min(1, max(0, CMSampleBufferGetPresentationTimeStamp(sample).seconds / seconds)))
          }
        }
      }
    }
    group.notify(queue: queue) { self.finish() }
  }

  /// Runs on `queue`.
  private func finish() {
    guard completion != nil, let reader, let writer else { return }
    if writer.status == .failed {
      return complete(.failure((writer.error ?? VideoError.failed("writer failed")).videoError()))
    }
    if reader.status == .failed {
      writer.cancelWriting()
      return complete(.failure((reader.error ?? VideoError.failed("reader failed")).videoError()))
    }
    writer.finishWriting {
      self.queue.async {
        if writer.status == .completed { return self.complete(.success(())) }
        self.complete(.failure((writer.error ?? VideoError.failed("writer did not complete")).videoError()))
      }
    }
  }
}
