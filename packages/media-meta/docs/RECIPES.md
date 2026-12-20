# Recipes

[Documentation](README.md) · [API reference](API.md)

## Check a picked video before upload

Read the header only, then decide. The call does not decode frames, so it is
safe on a 4 GB file.

```ts
import { MediaMeta } from '@nitro-toolkit/media-meta'

async function needsCompression(uri: string): Promise<boolean> {
  const info = await MediaMeta.inspect(uri)
  if (!info.video) return false // audio-only or not media
  const longEdge = Math.max(info.video.width, info.video.height)
  return longEdge > 1920 || (info.bitRate ?? 0) > 12_000_000
}
```

`width` and `height` are the encoded size. For a long-edge check the rotation
does not matter. For layout, swap them when `rotationDegrees` is 90 or 270.

## Display size of a photo

```ts
const { image } = await MediaMeta.inspect(photoUri)
if (image) {
  const turned = image.rotationDegrees % 180 !== 0
  const displayWidth = turned ? image.height : image.width
  const displayHeight = turned ? image.width : image.height
}
```

## Gallery asset from a picker

Pass the id the picker gives you. The call reads the library row and does not
open the file.

```ts
// expo-media-library: asset.id (iOS `ph://…` and Android `content://…` both work)
// expo-image-picker, iOS only: result.assets[0].assetId
// react-native-nitro-media-picker: pickedAsset.id
const asset = await MediaMeta.inspectLibraryAsset(id)
if (asset === undefined) {
  // Deleted, or outside a limited selection on iOS.
}
```

On Android, `expo-image-picker` gives no `assetId`, or only a row number, and
both are not accepted here. Call `inspect` on `result.assets[0].uri` instead.

Need codecs, frame rate or tags too? Call `inspect` on the asset's file:
the `content://` URI itself on Android, a file URI from the picker on iOS.

## Many files at once

Start all reads together. The native side limits how many run at the same
time, so this does not start one thread per file.

```ts
const infos = await Promise.all(uris.map((uri) => MediaMeta.inspect(uri)))
```

To keep going when some files fail, use `Promise.allSettled`.

## Handle errors by code

```ts
import { getMediaMetaErrorCode, MediaMeta } from '@nitro-toolkit/media-meta'

try {
  return await MediaMeta.inspect(uri)
} catch (error) {
  switch (getMediaMetaErrorCode(error)) {
    case 'not-found':
      return undefined // the user deleted it
    case 'permission':
      return askForAccessAgain()
    default:
      throw error
  }
}
```

## Put a time limit on an untrusted source

On Android, the package gives a document provider 60 seconds to open a file,
and then rejects with `timeout`. The package has no cancellation. To stop
waiting sooner, or to limit a platform reader on a broken file, race the call:

```ts
function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return Promise.race([
    promise,
    new Promise<never>((_, reject) => setTimeout(() => reject(new Error('timeout')), ms)),
  ])
}

const info = await withTimeout(MediaMeta.inspect(uri), 10_000)
```

The native read still finishes in the background; only your code stops
waiting.

## Read the capture location on Android

1. Declare `android.permission.ACCESS_MEDIA_LOCATION` in your manifest (with
   Expo: `expo-media-library`'s `isAccessMediaLocationEnabled`, or your own
   config plugin).
2. Request it at runtime together with `READ_MEDIA_IMAGES` / `READ_MEDIA_VIDEO`.
3. Call `inspect` on the MediaStore URI. With the permission, the package asks
   MediaStore for the original bytes, which keep the GPS data.

Photo picker URIs never carry a location.

## Test code that uses the package

`MediaMeta` needs the native module. In Jest, mock the package:

```ts
jest.mock('@nitro-toolkit/media-meta', () => ({
  MediaMeta: { inspect: jest.fn(), inspectLibraryAsset: jest.fn() },
  getMediaMetaErrorCode: (error: unknown) =>
    error instanceof Error ? error.message.match(/\[media-meta\/([a-z-]+)\]/)?.[1] : undefined,
}))
```
