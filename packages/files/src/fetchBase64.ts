/** Options for `fetchBase64`. */
export interface FetchBase64Options {
  /**
   * HTTP request headers, for example `{ Authorization: 'Bearer …' }`.
   *
   * @defaultValue `undefined`: no extra headers.
   */
  readonly headers?: Record<string, string>
}

/** A downloaded file as base64, from `fetchBase64`. */
export interface Base64Content {
  /** The response body as base64, without a `data:` prefix. */
  readonly base64: string
  /**
   * The MIME type from the `Content-Type` header without parameters, for
   * example `'image/png'`. `'application/octet-stream'` when the header is
   * missing.
   */
  readonly mimeType: string
  /** A `data:` URI for an image source, for example `data:image/png;base64,…`. */
  readonly dataUri: string
}

/**
 * Download a small file, such as an icon, into memory as base64. It uses the
 * global `fetch`, so the whole body is in JavaScript memory. It does not write
 * a file: pass `base64` to `writeText` with `encoding: 'base64'` to save it.
 *
 * @param url - The HTTP or HTTPS URL to download.
 * @param options - Request options.
 * @returns The body as base64, its MIME type, and a `data:` URI.
 * @throws `[file-toolkit/http]` when the HTTP status is not 2xx. Network
 *   errors reject without a toolkit code.
 *
 * @example
 * ```ts
 * const icon = await fetchBase64('https://example.com/icon.png')
 * await files.writeText({
 *   destination: files.location('cache', 'icon.png'),
 *   text: icon.base64,
 *   encoding: 'base64',
 *   mode: 'replace',
 *   atomicity: 'preferred',
 *   createParentDirectories: true,
 * })
 * ```
 */
export async function fetchBase64(
  url: string,
  options: FetchBase64Options = {}
): Promise<Base64Content> {
  const response = await fetch(url, { headers: options.headers })
  if (!response.ok) {
    throw new Error(`[file-toolkit/http] status ${response.status} for ${url}`)
  }
  const blob = await response.blob()
  const result = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result as string)
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(blob)
  })
  const base64 = result.slice(result.indexOf(',') + 1)
  // The type of a Blob differs between the platforms, the header does not.
  const contentType = response.headers.get('content-type') ?? ''
  const mimeType = contentType.split(';')[0]!.trim() || 'application/octet-stream'
  return { base64, mimeType, dataUri: `data:${mimeType};base64,${base64}` }
}
