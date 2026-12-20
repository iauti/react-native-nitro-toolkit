import {
  getMediaMetaErrorCode,
  type LibraryAssetInfo,
  type MediaInfo,
  type MediaInspector,
  type MediaMetaErrorCode,
} from '../src/index'

// Compile-time contract: the README examples' narrowing must type-check.
export async function describeVideo(
  inspector: MediaInspector,
  uri: string
): Promise<string> {
  const info: MediaInfo = await inspector.inspect(uri)
  if (info.video == null) return `${info.kind}, no video track`
  const sideways = info.video.rotationDegrees % 180 !== 0
  const width = sideways ? info.video.height : info.video.width
  return `${width}px ${info.video.codec} ${info.durationMs ?? 0}ms`
}

export async function libraryName(
  inspector: MediaInspector,
  id: string
): Promise<string | undefined> {
  const asset: LibraryAssetInfo | undefined =
    await inspector.inspectLibraryAsset(id)
  return asset?.name
}

export async function existsOnDisk(
  inspector: MediaInspector,
  uri: string
): Promise<boolean> {
  try {
    await inspector.inspect(uri)
    return true
  } catch (error) {
    const code: MediaMetaErrorCode | undefined = getMediaMetaErrorCode(error)
    if (code === 'not-found') return false
    throw error
  }
}

export function shouldRetry(code: MediaMetaErrorCode): boolean {
  switch (code) {
    case 'timeout':
    case 'unavailable':
      return true
    case 'invalid-uri':
    case 'not-found':
    case 'permission':
    case 'unreadable':
      return false
  }
}
