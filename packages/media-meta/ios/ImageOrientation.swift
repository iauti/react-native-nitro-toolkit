import ImageIO

/// How an EXIF orientation is applied on display: mirror first, then rotate clockwise.
struct ImageOrientation {
  let rotationDegrees: Double
  let isMirrored: Bool

  init(exif value: UInt32) {
    switch CGImagePropertyOrientation(rawValue: value) ?? .up {
    case .up: (rotationDegrees, isMirrored) = (0, false)
    case .upMirrored: (rotationDegrees, isMirrored) = (0, true)
    case .down: (rotationDegrees, isMirrored) = (180, false)
    case .downMirrored: (rotationDegrees, isMirrored) = (180, true)
    case .leftMirrored: (rotationDegrees, isMirrored) = (270, true)
    case .right: (rotationDegrees, isMirrored) = (90, false)
    case .rightMirrored: (rotationDegrees, isMirrored) = (90, true)
    case .left: (rotationDegrees, isMirrored) = (270, false)
    }
  }
}
