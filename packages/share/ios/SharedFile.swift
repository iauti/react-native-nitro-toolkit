import UIKit

/// A file in the share sheet, with a subject for mail apps.
final class SharedFile: NSObject, UIActivityItemSource {
  private let url: URL
  private let subject: String

  init(url: URL, subject: String?) {
    self.url = url
    self.subject = subject ?? ""
  }

  func activityViewControllerPlaceholderItem(_ controller: UIActivityViewController) -> Any { url }

  func activityViewController(
    _ controller: UIActivityViewController,
    itemForActivityType activityType: UIActivity.ActivityType?
  ) -> Any? { url }

  func activityViewController(
    _ controller: UIActivityViewController,
    subjectForActivityType activityType: UIActivity.ActivityType?
  ) -> String { subject }
}
