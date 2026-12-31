import { getVideoErrorCode, Video, type CompressedVideo } from '../src/index'

// Compile-time contract: the README examples must type-check.
export async function compressClip(
  uri: string,
  onProgress: (progress: number) => void
): Promise<CompressedVideo | undefined> {
  const compression = Video.createCompression({
    sourceUri: uri,
    maxSize: 1920,
    bitRate: 6_000_000,
  })
  const subscription = compression.addOnProgressListener(onProgress)
  try {
    return await compression.start()
  } catch (error) {
    if (getVideoErrorCode(error) === 'cancelled') return undefined
    throw error
  } finally {
    subscription.remove()
  }
}
