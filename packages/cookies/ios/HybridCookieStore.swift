import Foundation
import NitroModules

final class HybridCookieStore: HybridCookieStoreSpec {
  private let storage = HTTPCookieStorage.shared

  func getCookies(url: String) throws -> Promise<[Cookie]> {
    let url = try Self.httpURL(url)
    return Promise.parallel { [storage] in
      (storage.cookies(for: url) ?? []).map { cookie in
        Cookie(
          name: cookie.name,
          value: cookie.value,
          domain: cookie.domain,
          path: cookie.path,
          expiresAt: cookie.expiresDate,
          isSecure: cookie.isSecure,
          isHttpOnly: cookie.isHTTPOnly
        )
      }
    }
  }

  func clearCookies(url: String) throws -> Promise<Void> {
    let url = try Self.httpURL(url)
    return Promise.parallel { [storage] in
      storage.cookies(for: url)?.forEach(storage.deleteCookie)
    }
  }

  func clearAllCookies() throws -> Promise<Void> {
    Promise.parallel { [storage] in
      storage.cookies?.forEach(storage.deleteCookie)
    }
  }

  private static func httpURL(_ text: String) throws -> URL {
    guard let url = URL(string: text), url.host != nil, ["http", "https"].contains(url.scheme?.lowercased()) else {
      throw RuntimeError("[cookie-store/invalid-url] expected an http:// or https:// URL")
    }
    return url
  }
}
