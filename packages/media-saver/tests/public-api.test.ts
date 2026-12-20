import { getMediaSaverErrorCode, MediaSaver } from '../src/index'

// Compile-time contract: the README example must type-check.
export async function saveVideo(uri: string): Promise<string | undefined> {
  try {
    return await MediaSaver.saveFile({ uri, collection: 'videos', album: 'Trips' })
  } catch (error) {
    if (getMediaSaverErrorCode(error) === 'permission') return undefined
    throw error
  }
}

// @ts-expect-error documents belong in `downloads`
MediaSaver.saveFile({ uri: '/a.pdf', collection: 'documents' })
