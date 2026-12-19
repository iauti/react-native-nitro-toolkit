import NitroModules
import UIKit

final class HybridFileSharer: HybridFileSharerSpec {
  func shareFiles(options: ShareFilesOptions) throws -> Promise<ShareOutcome> {
    guard !options.uris.isEmpty else {
      throw ShareError.invalidUri("uris must not be empty")
    }
    let files = try options.uris.map {
      SharedFile(url: try URL.existingFile(fromUri: $0), subject: options.subject)
    }
    let promise = Promise<ShareOutcome>()
    DispatchQueue.main.async {
      do {
        let presenter = try UIViewController.topmost()
        let sheet = UIActivityViewController(activityItems: files, applicationActivities: nil)
        sheet.completionWithItemsHandler = { [weak sheet] _, isCompleted, _, error in
          // UIKit can call this again when the person cancels one action and then chooses another.
          sheet?.completionWithItemsHandler = nil
          if let error {
            promise.reject(withError: ShareError.unavailable(error.localizedDescription))
          } else {
            promise.resolve(withResult: isCompleted ? .completed : .dismissed)
          }
        }
        // On iPad the sheet is a popover and needs an anchor.
        if let popover = sheet.popoverPresentationController, let view = presenter.view {
          popover.sourceView = view
          popover.sourceRect = CGRect(x: view.bounds.midX, y: view.bounds.midY, width: 0, height: 0)
          popover.permittedArrowDirections = []
        }
        presenter.present(sheet, animated: true)
      } catch {
        promise.reject(withError: error)
      }
    }
    return promise
  }

  func openFile(options: OpenFileOptions) throws -> Promise<Void> {
    let url = try URL.existingFile(fromUri: options.uri)
    let promise = Promise<Void>()
    DispatchQueue.main.async {
      do {
        try FilePreview.open(url: url, mimeType: options.mimeType, from: UIViewController.topmost())
        promise.resolve()
      } catch {
        promise.reject(withError: error)
      }
    }
    return promise
  }
}
