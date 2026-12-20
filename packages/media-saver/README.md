# @nitro-toolkit/media-saver

Save photos, videos, and other files to Photos on iOS and to MediaStore on Android,
in React Native.

[![npm](https://img.shields.io/npm/v/@nitro-toolkit/media-saver.svg)](https://www.npmjs.com/package/@nitro-toolkit/media-saver)
[![CI](https://github.com/iauti/react-native-nitro-toolkit/actions/workflows/ci.yml/badge.svg)](https://github.com/iauti/react-native-nitro-toolkit/actions/workflows/ci.yml)
[![MIT](https://img.shields.io/badge/license-MIT-blue.svg)](https://github.com/iauti/react-native-nitro-toolkit/blob/HEAD/LICENSE)
![platforms](https://img.shields.io/badge/platforms-iOS%20%7C%20Android-lightgrey)

## Features

- Copy an image or a video into Photos (iOS) or MediaStore (Android) with one call.
- Android: also audio to `Music` and any file to `Download`.
- Optional album: a Photos album on iOS, a subfolder on Android. It is created when
  it is missing.
- Asks for the smallest iOS permission that works: add-only without an album.
- Android 10+ needs no permission. Other apps see the item only when the copy is
  complete.
- Typed error codes (`[media-saver/…]`), including `permission` instead of a crash
  when an Info.plist key is missing.

## Requirements

| | Version |
| --- | --- |
| React Native | New Architecture |
| `react-native-nitro-modules` | 0.37.x (`>=0.37.1 <0.38.0`) |
| iOS | React Native default (`min_ios_version_supported`) |
| Android minSdk | React Native default (library fallback: 23). `saveFile` needs Android 10 (API 29). |
| Expo | Development build. Expo Go is not supported. |

## Installation

```bash
npm install @nitro-toolkit/media-saver react-native-nitro-modules@0.37.1
cd ios && pod install
```

The package contains native code. Rebuild the app after you install it; a Metro
reload is not enough. In Expo, use `npx expo install` and a development build
(`npx expo run:ios` / `npx expo run:android`).

### Permissions / configuration

**iOS:** the first call asks the person for access to Photos. Add the text for the
question to Info.plist:

| Key | Needed for | Access the call asks for |
| --- | --- | --- |
| `NSPhotoLibraryAddUsageDescription` | `saveFile` without `album` | add-only |
| `NSPhotoLibraryUsageDescription` | `saveFile` with `album` | full (read and write) |

iOS shows albums only to an app with full access, so a limited selection rejects a
call with `album`. When the key is missing, the call rejects with `permission`. In
Expo, set the keys in `ios.infoPlist` of the app config:

```json
{
  "expo": {
    "ios": {
      "infoPlist": {
        "NSPhotoLibraryAddUsageDescription": "Save your videos to Photos.",
        "NSPhotoLibraryUsageDescription": "Save your videos to an album in Photos."
      }
    }
  }
}
```

**Android:** no manifest entry and no runtime permission.

| Android version | Behavior |
| --- | --- |
| 10 (API 29) and newer | Saves through MediaStore with a relative path. No permission. |
| 9 (API 28) and older | Rejects with `unavailable`. |

## Quick start

```ts
import { getMediaSaverErrorCode, MediaSaver } from '@nitro-toolkit/media-saver'

try {
  const id = await MediaSaver.saveFile({
    uri: 'file:///…/Caches/clip.mp4',
    collection: 'videos',
    album: 'Trips', // optional
  })
  // iOS: a PHAsset local identifier. Android: a content:// URI.
} catch (error) {
  if (getMediaSaverErrorCode(error) !== 'permission') throw error
  // Ask the person to allow access in Settings.
}
```

## API reference

### `MediaSaver.saveFile(options)`

```ts
saveFile(options: SaveFileOptions): Promise<string>
```

Copies a file into the media library, and into an album when you give one. The
source file stays.

| Option | Type | Description |
| --- | --- | --- |
| `uri` | `string` | File to save. `file://` URI or absolute path; on Android also a `content://` URI that your app can read. |
| `collection` | `MediaCollection` | `'images' \| 'videos' \| 'audio' \| 'downloads'`. See the table below. |
| `album` | `string?` | Album (iOS) or subfolder (Android). Created when it is missing. iOS matches an existing album by title. Android allows one folder name only: not empty, no `/`, not `.` or `..`. |

| `collection` | iOS | Android |
| --- | --- | --- |
| `images` | Photos | `Pictures/<album>` |
| `videos` | Photos | `Movies/<album>` |
| `audio` | rejects with `unsupported` | `Music/<album>` |
| `downloads` | rejects with `unsupported` | `Download/<album>` |

Returns the id of the new item: a `PHAsset` local identifier on iOS, a `content://`
MediaStore URI on Android. To read the item back, use `inspectLibraryAsset(id)`
(iOS) or `inspect(id)` (Android) of
[@nitro-toolkit/media-meta](https://github.com/iauti/react-native-nitro-toolkit/tree/HEAD/packages/media-meta#readme).
Both need their own read permission.

- Android takes the item name from the file name (for a `content://` URI, from
  its display name) and the MIME type from the content provider or the file
  extension. The item stays hidden from other apps until the copy is complete. A
  failed copy deletes the item.
- MediaStore rejects a type that the collection does not take, for example a PDF in
  `images`. `downloads` takes any file.

Errors: `invalid-uri`, `not-found`, `invalid-album`, `permission`, `unsupported`,
`unavailable`, `io`.

### `getMediaSaverErrorCode(error)`

```ts
getMediaSaverErrorCode(error: unknown): MediaSaverErrorCode | undefined
```

Returns the code of an error from this package, or `undefined` for any other value.

### Types

`MediaLibraryWriter` (type of `MediaSaver`), `SaveFileOptions`, `MediaCollection`,
`MediaSaverErrorCode`.

## Platform differences

| | iOS | Android |
| --- | --- | --- |
| Library | Photos | MediaStore (shared storage) |
| Collections | `images`, `videos` | all four |
| `album` | Photos album, needs full access | subfolder of the collection folder |
| Permission | asked on the first call | none (Android 10+) |
| `content://` URIs | `invalid-uri` | accepted |
| Returned id | `PHAsset` local identifier | `content://` URI |
| Input errors (`invalid-uri`, `not-found`, `invalid-album`, collection `unsupported`) | thrown synchronously | promise rejects |

On iOS, use `await` inside `try`/`catch`, not `.catch()`, to catch every error.

## Errors

Every error message contains a code, for example `[media-saver/permission] the
person did not allow access to Photos`. Read it with `getMediaSaverErrorCode(error)`.

| Code | When |
| --- | --- |
| `invalid-uri` | the URI has another scheme; on Android also when it has no file name |
| `not-found` | the file does not exist |
| `invalid-album` | the album is empty; on Android also when it is not one folder name |
| `permission` | iOS only: the person did not allow access, has only a limited selection and the call has an `album`, or the Info.plist key is missing |
| `unsupported` | `audio` or `downloads` on iOS, or Photos or MediaStore does not take the file |
| `unavailable` | Android only: Android 9 or older, or React Native is not running |
| `io` | a read or write failed, or the library did not create the item |

## Troubleshooting

- **`permission` although the person allowed access:** the call has an `album` and
  the person chose **Limited Access**. Save without `album`, or ask for full access.
- **`permission` on the first call, with no prompt:** the Info.plist key for the
  call is missing. Add it and rebuild the app.
- **`unsupported` on Android:** the MIME type does not fit the collection. Use
  `downloads` for documents and other files.
- **An error without a code for a `content://` URI on Android:** your app has no
  read access to the URI. Copy the file into app storage first, for example with
  `importFile()` of
  [@nitro-toolkit/files](https://github.com/iauti/react-native-nitro-toolkit/tree/HEAD/packages/files#readme).

## Related packages

- [@nitro-toolkit/files](https://github.com/iauti/react-native-nitro-toolkit/tree/HEAD/packages/files#readme): read, write, and manage local files.
- [@nitro-toolkit/media-meta](https://github.com/iauti/react-native-nitro-toolkit/tree/HEAD/packages/media-meta#readme): read duration, size, codecs, and capture data of media files.
- [@nitro-toolkit/compress](https://github.com/iauti/react-native-nitro-toolkit/tree/HEAD/packages/compress#readme): create and extract ZIP archives.
- [@nitro-toolkit/share](https://github.com/iauti/react-native-nitro-toolkit/tree/HEAD/packages/share#readme): share files with the share sheet, and open them in other apps.
- [@nitro-toolkit/cookies](https://github.com/iauti/react-native-nitro-toolkit/tree/HEAD/packages/cookies#readme): read and clear the HTTP cookies of `fetch`.

## License

MIT © IAUTI Labs
