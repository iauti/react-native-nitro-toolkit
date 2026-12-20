import { FileSharing, getShareErrorCode } from '../src/index'

// Compile-time contract: the README examples must type-check.
export async function shareReport(uri: string): Promise<boolean> {
  const outcome = await FileSharing.shareFiles({ uris: [uri], subject: 'Report' })
  return outcome !== 'dismissed'
}

export async function openReport(uri: string): Promise<boolean> {
  try {
    await FileSharing.openFile({ uri, mimeType: 'application/pdf' })
    return true
  } catch (error) {
    if (getShareErrorCode(error) === 'no-app') return false
    throw error
  }
}
