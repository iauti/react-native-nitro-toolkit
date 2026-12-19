import UIKit

extension UIViewController {
  /// The view controller that can present next, in the window that has the focus.
  static func topmost() throws -> UIViewController {
    let windows = UIApplication.shared.connectedScenes
      .filter { $0.activationState == .foregroundActive || $0.activationState == .foregroundInactive }
      .compactMap { $0 as? UIWindowScene }
      .flatMap(\.windows)
    guard var top = (windows.first(where: \.isKeyWindow) ?? windows.first)?.rootViewController else {
      throw ShareError.unavailable("the app has no visible window")
    }
    while let presented = top.presentedViewController, !presented.isBeingDismissed {
      top = presented
    }
    return top
  }
}
