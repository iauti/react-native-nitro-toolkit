import UIKit
import UniformTypeIdentifiers

/// Shows one file. UIKit does not retain the controller, so the instance keeps itself until the file closes.
final class FilePreview: NSObject, UIDocumentInteractionControllerDelegate {
  private static var active: Set<FilePreview> = []

  private let controller: UIDocumentInteractionController
  private let presenter: UIViewController

  private init(url: URL, mimeType: String?, presenter: UIViewController) {
    controller = UIDocumentInteractionController(url: url)
    self.presenter = presenter
    super.init()
    if let mimeType, let type = UTType(mimeType: mimeType) {
      controller.uti = type.identifier
    }
    controller.delegate = self
  }

  static func open(url: URL, mimeType: String?, from presenter: UIViewController) throws {
    let preview = FilePreview(url: url, mimeType: mimeType, presenter: presenter)
    active.insert(preview)
    // Types without a preview get the list of apps that can open them.
    guard preview.controller.presentPreview(animated: true) || preview.presentApps() else {
      active.remove(preview)
      throw ShareError.noApp("no app can open \(url.lastPathComponent)")
    }
  }

  private func presentApps() -> Bool {
    let view: UIView = presenter.view
    let center = CGRect(x: view.bounds.midX, y: view.bounds.midY, width: 1, height: 1)
    return controller.presentOptionsMenu(from: center, in: view, animated: true)
  }

  func documentInteractionControllerViewControllerForPreview(
    _ controller: UIDocumentInteractionController
  ) -> UIViewController { presenter }

  func documentInteractionControllerDidEndPreview(_ controller: UIDocumentInteractionController) {
    Self.active.remove(self)
  }

  func documentInteractionControllerDidDismissOptionsMenu(_ controller: UIDocumentInteractionController) {
    Self.active.remove(self)
  }
}
