import { getZipErrorCode, ZipArchive, type ExtractedFiles } from '../src/index'

// Compile-time contract: the README examples must type-check.
export async function backup(folder: string, archive: string): Promise<string> {
  const zip = await ZipArchive.create({
    source: folder,
    destination: archive,
    collision: 'replace',
  })
  return `${zip.uri}: ${zip.entryCount} entries, ${zip.byteCount} bytes`
}

export async function restore(
  archive: string,
  folder: string
): Promise<ExtractedFiles | undefined> {
  try {
    return await ZipArchive.extract({
      source: archive,
      destination: folder,
      collision: 'fail',
      maxByteCount: 100_000_000n,
    })
  } catch (error) {
    if (getZipErrorCode(error) === 'already-exists') return undefined
    throw error
  }
}

// @ts-expect-error the limit protects against ZIP bombs, so it is required
ZipArchive.extract({ source: '/a', destination: '/b', collision: 'fail' })
