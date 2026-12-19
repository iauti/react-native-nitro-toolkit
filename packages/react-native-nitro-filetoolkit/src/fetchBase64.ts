export interface FetchBase64Options {
  readonly headers?: Record<string, string>
}

export interface Base64Content {
  readonly base64: string
  readonly mimeType: string
  /** Ready for an image source: `data:image/png;base64,…`. */
  readonly dataUri: string
}

/**
 * Downloads a small file, such as an icon, into memory as base64. Rejects when
 * the HTTP status is not 2xx.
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
