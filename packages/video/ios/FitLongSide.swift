import CoreGraphics

/// Scales a size down so that its longest side is at most `maxSize`, and keeps the aspect
/// ratio. Encoders need even sizes, so both sides round to an even number.
enum FitLongSide {
  static func fit(_ size: CGSize, maxSize: Int?) -> (width: Int, height: Int) {
    let longSide = max(size.width, size.height)
    let scale = maxSize.map { longSide > CGFloat($0) ? CGFloat($0) / longSide : 1 } ?? 1
    return (even(size.width * scale), even(size.height * scale))
  }

  private static func even(_ value: CGFloat) -> Int { max(2, Int((value / 2).rounded()) * 2) }
}
