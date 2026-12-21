# @nitro-toolkit/media-meta

Read photo, video and audio metadata in React Native without decoding the
media. Built on [Nitro Modules](https://nitro.margelo.com).

[![npm](https://img.shields.io/npm/v/@nitro-toolkit/media-meta.svg)](https://www.npmjs.com/package/@nitro-toolkit/media-meta)
[![CI](https://github.com/iauti/react-native-nitro-toolkit/actions/workflows/ci.yml/badge.svg)](https://github.com/iauti/react-native-nitro-toolkit/actions/workflows/ci.yml)
[![license: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](https://github.com/iauti/react-native-nitro-toolkit/blob/main/packages/media-meta/LICENSE)
![platforms: iOS | Android](https://img.shields.io/badge/platforms-iOS%20%7C%20Android-lightgrey)

## Features

- Size, duration, bit rate, codecs, frame rate, sample rate, rotation,
  capture date, GPS location and music tags from one call.
- Reads only the header, never pixels or samples. For MP4 and MOV, a 76 MB
  video costs the same as a 0.5 s clip.
- One shared C++ MP4/MOV reader on both platforms, so iOS and Android return
  the same values for the same MP4, MOV, M4A or 3GP file.
- Reads a Photos or MediaStore row by the id a picker returns, without
  opening the file.
- Accepts `file://`, absolute paths and Android `content://` URIs (document
  providers, MediaStore, photo picker).
- Bounded native thread pools: `Promise.all` over a full gallery is safe.

## Requirements

| | Version |
| --- | --- |
| React Native | New Architecture |
| `react-native-nitro-modules` | 0.37.x (`>=0.37.1 <0.38.0`) |
| iOS | React Native default (`min_ios_version_supported`) |
| Android minSdk | React Native default (library fallback: 23). Below API 26, turn on [core library desugaring](https://developer.android.com/studio/write/java8-support#library-desugaring): the package uses `java.time`. |
| Expo | Development build. Expo Go is not supported. |

## Installation

```bash
npm install @nitro-toolkit/media-meta react-native-nitro-modules@0.37.1
cd ios && pod install
```

The package contains native code. Rebuild the app after you install it
(`npx expo run:ios` / `npx expo run:android`, or a new Xcode / Gradle build).
A JavaScript reload or an OTA update does not add native code.

### Permissions and configuration

The package declares no permissions and asks for none. It reads what the app
already has access to.

| To read | iOS | Android |
| --- | --- | --- |
| A file the app owns, or a picker result | Nothing | Nothing |
| A library asset with `inspectLibraryAsset` | Photos access (full or limited), requested by your picker or media library package. That package also needs `NSPhotoLibraryUsageDescription` in `Info.plist`. | `READ_MEDIA_IMAGES` / `READ_MEDIA_VIDEO` / `READ_MEDIA_AUDIO` (Android 13+) or `READ_EXTERNAL_STORAGE` (Android 12 and lower) for MediaStore URIs. Photo picker URIs need none. |
| GPS location of a MediaStore file | Nothing | `ACCESS_MEDIA_LOCATION`, declared in your manifest and granted at runtime. Without it, MediaStore removes the location. |

The iOS pod ships a privacy manifest (`PrivacyInfo.xcprivacy`) for its file
timestamp reads.

## Quick start

```ts
import { getMediaMetaErrorCode, MediaMeta } from '@nitro-toolkit/media-meta'

async function describe(uri: string) {
  try {
    const info = await MediaMeta.inspect(uri)
    if (info.video) {
      const sideways = info.video.rotationDegrees % 180 !== 0
      const width = sideways ? info.video.height : info.video.width
      const height = sideways ? info.video.width : info.video.height
      return `${width}×${height} ${info.video.codec}, ${info.durationMs ?? 0} ms`
    }
    if (info.image) return `${info.image.width}×${info.image.height} photo`
    return `${info.kind}, ${info.byteCount} bytes`
  } catch (error) {
    if (getMediaMetaErrorCode(error) === 'not-found') return 'deleted'
    throw error
  }
}
```

The shape of a result for an iPhone video (the values are examples):

```ts
{
  uri: 'file:///…/IMG_0042.MOV',
  name: 'IMG_0042.MOV',
  mimeType: 'video/quicktime',
  byteCount: 12_640_000,
  modifiedAt: Date,
  kind: 'video',
  durationMs: 12_480,
  bitRate: 8_100_000,
  capturedAt: Date,
  location: { latitude: 59.91, longitude: 10.75, altitude: 12.3 },
  video: { width: 1920, height: 1080, rotationDegrees: 90, frameRate: 30, codec: 'hevc', codecTag: 'hvc1' },
  audio: { sampleRate: 44100, channelCount: 2, codec: 'aac', codecTag: 'mp4a' },
  tags: { make: 'Apple', model: 'iPhone 15 Pro', software: '18.1' },
}
```

## API reference

The package exports one object, `MediaMeta`, one function,
`getMediaMetaErrorCode`, and types. Fields marked `?` can be missing. The
[full API reference](https://github.com/iauti/react-native-nitro-toolkit/blob/main/packages/media-meta/docs/API.md)
has more detail on each field.

| Export | Kind | Purpose |
| --- | --- | --- |
| [`MediaMeta`](#mediameta) | object (`MediaInspector`) | Reads file and library metadata |
| [`getMediaMetaErrorCode`](#getmediametaerrorcodeerror) | function | Reads the code from a rejection |
| [`MediaInspector`](#mediameta) | type | The type of `MediaMeta` |
| [`MediaInfo`](#mediainfo) | type | Result of `inspect` |
| [`ImageInfo`](#imageinfo) | type | Image size and orientation |
| [`VideoTrackInfo`](#videotrackinfo) | type | First video track |
| [`AudioTrackInfo`](#audiotrackinfo) | type | First audio track |
| [`MediaTags`](#mediatags) | type | Text tags and capturing device |
| [`GeoLocation`](#geolocation) | type | Capture location |
| [`LibraryAssetInfo`](#libraryassetinfo) | type | Result of `inspectLibraryAsset` |
| [`MediaKind`](#mediakind) | type | `'image' \| 'video' \| 'audio' \| 'unknown'` |
| [`VideoCodec`](#videocodec-and-audiocodec), [`AudioCodec`](#videocodec-and-audiocodec) | type | Codec names |
| [`MediaMetaErrorCode`](#errors) | type | Error codes |

### `MediaMeta`

`MediaMeta` is a `MediaInspector`. The native object is created when the
module is imported, so the import throws when the app binary does not contain
the native code. In Jest, mock the package (see
[Recipes](https://github.com/iauti/react-native-nitro-toolkit/blob/main/packages/media-meta/docs/RECIPES.md#test-code-that-uses-the-package)).

Both methods run on native worker threads and never block the JS thread.
iOS reads at most 4 files at the same time, and library rows one at a time.
Android reads at most 4 local files, 4 files served by other apps, and 2
library rows at the same time. More calls wait for a free thread.

#### `MediaMeta.inspect(uri)`

```ts
inspect(uri: string): Promise<MediaInfo>
```

Reads the file attributes and the container header or EXIF block of a local
file. Pixels and samples are never decoded.

| Parameter | Type | Description |
| --- | --- | --- |
| `uri` | `string` | `file://` URI or absolute path (both platforms). `content://` URI (Android: document providers, MediaStore, photo picker). |

**Returns** a [`MediaInfo`](#mediainfo). A readable file that is not media,
and a damaged image, resolve with `kind: 'unknown'` and only the file fields.

**Rejects with** `invalid-uri`, `not-found`, `permission`, `unreadable`, and
on Android `timeout` and `unavailable`. See [Errors](#errors).

**Platform notes**

- iOS does not accept `ph://` ids or `PHAsset` local identifiers. Use
  `inspectLibraryAsset` for them.
- Android: with `ACCESS_MEDIA_LOCATION` granted, a MediaStore URI is opened
  as the original file, which keeps its GPS data.
- Android: a document provider gets 60 seconds to open the file, then the
  call rejects with `timeout`.

```ts
const info = await MediaMeta.inspect('file:///path/to/clip.mp4')
const megabits = (info.bitRate ?? 0) / 1_000_000
```

#### `MediaMeta.inspectLibraryAsset(id)`

```ts
inspectLibraryAsset(id: string): Promise<LibraryAssetInfo | undefined>
```

Reads the media library's database row for one asset. The file is not opened.

| Parameter | Type | Description |
| --- | --- | --- |
| `id` | `string` | iOS: `PHAsset` local identifier, or `ph://<localIdentifier>` (`expo-media-library` `Asset.id`). Android: MediaStore URI (`content://media/…`), photo picker URI, or `content://com.android.providers.media.documents/…` URI (mapped to its MediaStore row). |

**Returns** a [`LibraryAssetInfo`](#libraryassetinfo), or `undefined` when
the library has no asset with this id.

**Rejects with** `permission`, and on Android `invalid-uri`, `unreadable` and
`unavailable`. See [Errors](#errors).

**Platform notes**

- iOS: with limited access ("Selected photos"), an asset outside the
  selection resolves `undefined`. On Android it rejects with `permission`.
- iOS accepts any string; an unknown id resolves `undefined`.
- Android has no location in library rows. Call `inspect` on the same URI.

```ts
// The id a picker hands back: a PHAsset local identifier on iOS,
// a MediaStore or photo picker content:// URI on Android.
const asset = await MediaMeta.inspectLibraryAsset(pickedAsset.id)
asset?.displayWidth // orientation already applied
```

### `getMediaMetaErrorCode(error)`

```ts
getMediaMetaErrorCode(error: unknown): MediaMetaErrorCode | undefined
```

| Parameter | Type | Description |
| --- | --- | --- |
| `error` | `unknown` | Any value caught from a `MediaMeta` call, or from other code |

**Returns** the [`MediaMetaErrorCode`](#errors), or `undefined` when `error` is
not an `Error` or does not come from this package.

### `MediaInfo`

| Field | Type | Unit / notes |
| --- | --- | --- |
| `uri` | `string` | As passed in |
| `name?` | `string` | File name or provider display name |
| `mimeType?` | `string` | From the provider or the file extension |
| `byteCount?` | `number` | Bytes |
| `modifiedAt?` | `Date` | File modification time |
| `kind` | `MediaKind` | Tells which of `image`, `video`, `audio` can be present |
| `capturedAt?` | `Date` | From EXIF or container metadata. Dates before 1971 are placeholders and are left out |
| `location?` | `GeoLocation` | From EXIF GPS or the QuickTime ISO 6709 tag |
| `durationMs?` | `number` | Milliseconds. Audio and video |
| `bitRate?` | `number` | Bits per second. Audio and video |
| `image?` | `ImageInfo` | When `kind` is `'image'` |
| `video?` | `VideoTrackInfo` | First video track |
| `audio?` | `AudioTrackInfo` | First audio track |
| `tags` | `MediaTags` | Always present; its fields are optional |

| `kind` | `image` | `video` | `audio` |
| --- | --- | --- | --- |
| `'image'` | present | – | – |
| `'video'` | – | present (missing only when Android cannot read the track size) | present when the file has sound |
| `'audio'` | – | – | present |
| `'unknown'` | – | – | – |

TypeScript does not narrow these fields from `kind`. Check the field itself,
such as `if (info.video)`.

### `ImageInfo`

| Field | Type | Unit / notes |
| --- | --- | --- |
| `width`, `height` | `number` | Pixels. Stored size, before rotation |
| `rotationDegrees` | `number` | Degrees clockwise: 0, 90, 180 or 270, from the EXIF orientation |
| `isMirrored` | `boolean` | Horizontal mirror from the EXIF orientation. It applies before the rotation |

### `VideoTrackInfo`

| Field | Type | Unit / notes |
| --- | --- | --- |
| `width`, `height` | `number` | Pixels. Encoded size, before rotation. A pixel aspect ratio is not applied |
| `rotationDegrees` | `number` | Degrees clockwise: 0, 90, 180 or 270. A mirror is not reported |
| `frameRate?` | `number` | Frames per second |
| `codec` | `VideoCodec` | |
| `codecTag?` | `string` | Four-character code, such as `hvc1` |

For display, swap `width` and `height` when `rotationDegrees` is 90 or 270
(the same rule applies to `ImageInfo`).

### `AudioTrackInfo`

| Field | Type | Unit / notes |
| --- | --- | --- |
| `sampleRate?` | `number` | Hertz (samples per second) |
| `channelCount?` | `number` | Channels: 1 mono, 2 stereo |
| `codec` | `AudioCodec` | |
| `codecTag?` | `string` | Four-character code, such as `mp4a` |

### `MediaTags`

`title?`, `artist?`, `album?`, `make?`, `model?`, `software?`, all `string`.
Music tags come from ID3, iTunes items or QuickTime user data. `make`,
`model` and `software` come from EXIF or QuickTime metadata.

### `GeoLocation`

| Field | Type | Unit / notes |
| --- | --- | --- |
| `latitude` | `number` | Degrees (WGS 84). Positive is north |
| `longitude` | `number` | Degrees (WGS 84). Positive is east |
| `altitude?` | `number` | Meters above sea level |

### `LibraryAssetInfo`

| Field | Type | Unit / notes |
| --- | --- | --- |
| `id` | `string` | As passed in |
| `kind` | `MediaKind` | |
| `name?` | `string` | Original file name, such as `IMG_0042.HEIC` |
| `mimeType?` | `string` | Such as `image/heic` |
| `byteCount?` | `number` | Bytes. iOS reads an undocumented Photos field, so it can be missing |
| `displayWidth?`, `displayHeight?` | `number` | Pixels, orientation already applied |
| `durationMs?` | `number` | Milliseconds. Video and audio |
| `capturedAt?` | `Date` | When the photo or video was taken |
| `modifiedAt?` | `Date` | iOS: when Photos last changed the asset. Android: the file's modification time |
| `location?` | `GeoLocation` | iOS only |
| `isFavorite?` | `boolean` | Missing for Android photo picker URIs and below Android 11 |

On iOS, an asset edited in Photos describes the edited version, except `name`:
it stays the name of the original file.

### `MediaKind`

`'image' | 'video' | 'audio' | 'unknown'`. A video with sound is `'video'`.
`'unknown'` means the file could not be read as media.

### `VideoCodec` and `AudioCodec`

| Type | Values |
| --- | --- |
| `VideoCodec` | `'h264'`, `'hevc'`, `'av1'`, `'vp8'`, `'vp9'`, `'prores'`, `'mpeg4'`, `'h263'`, `'other'` |
| `AudioCodec` | `'aac'`, `'mp3'`, `'opus'`, `'vorbis'`, `'flac'`, `'alac'`, `'pcm'`, `'ac3'`, `'eac3'`, `'amr'`, `'other'` |

`'other'` means the codec is not in the list; `codecTag` holds the raw code
when there is one. Dolby Vision tracks map to their base codec (`h264`,
`hevc` or `av1`).

## Platform differences

| Topic | iOS | Android |
| --- | --- | --- |
| `inspect` URIs | `file://`, absolute paths | `file://`, absolute paths, `content://` |
| `inspectLibraryAsset` ids | `PHAsset` local identifier, `ph://…` | MediaStore, photo picker and media documents `content://` URIs |
| Images | ImageIO header read | `BitmapFactory` bounds + androidx `ExifInterface` |
| MP4, MOV, M4A, 3GP, fragmented MP4 | Shared C++ reader | Same C++ reader over JNI |
| Other audio/video | AVFoundation (`AVURLAsset`) | `MediaMetadataRetriever` + `MediaExtractor` |
| `codecTag` from the fallback reader | Core Audio / AVFoundation code | Missing |
| `make`, `model`, `software` from the fallback reader | Present when the file has them | Missing |
| `LibraryAssetInfo.location` | Present when recorded | Always missing |
| Limited ("Selected photos") access, asset outside the selection | Resolves `undefined` | Rejects with `permission` |
| `timeout` and `unavailable` errors | Never | Possible |

## Errors

Every rejection is an `Error` whose message holds a code in brackets, such as
`[media-meta/not-found]`. The native layer can put text before it, so do not
match the start of the message. Read it with `getMediaMetaErrorCode`:

```ts
import { getMediaMetaErrorCode, MediaMeta } from '@nitro-toolkit/media-meta'

const info = await MediaMeta.inspect(uri).catch((error: unknown) => {
  if (getMediaMetaErrorCode(error) === 'not-found') return undefined
  throw error
})
```

| Code | When |
| --- | --- |
| `invalid-uri` | `inspect`: the URI is not `file://`, an absolute path, or (Android) `content://`. `inspectLibraryAsset`, Android only: `id` is not a media `content://` URI, or MediaStore has no table for it |
| `not-found` | `inspect`: nothing exists at the URI |
| `permission` | The app may not read the file or the library. Android: MediaStore hides rows the app may not read, so a missing row without full media access rejects with this code too |
| `unreadable` | `inspect`: the source exists but cannot be opened (not a regular file, attributes unreadable, or an Android provider returns no file), or its type says audio or video but no reader can parse the header, or an MP4 or MOV file ends inside its `moov` box. `inspectLibraryAsset`, Android only: the library returned no answer |
| `timeout` | Android only: a content provider did not open the file in 60 seconds |
| `unavailable` | Android only: called before React Native's application context exists |

## Troubleshooting

- **The import throws, or `MediaInspector` is not found.** The native code is
  not in the app binary. Rebuild the app, and install
  `react-native-nitro-modules` too.
- **`invalid-uri` on iOS for a Photos asset.** `inspect` reads files only.
  Call `inspectLibraryAsset` with the asset id.
- **`location` is missing on Android.** Grant `ACCESS_MEDIA_LOCATION` and call
  `inspect` on the MediaStore URI. Photo picker URIs never carry a location.
- **iOS and Android numbers differ.** For MP4, MOV, M4A and 3GP (fragmented MP4
  too) both use the same C++ reader. Other formats use the platform readers, so `bitRate`,
  `frameRate` and `codecTag` can differ.

[Troubleshooting guide](https://github.com/iauti/react-native-nitro-toolkit/blob/main/packages/media-meta/docs/TROUBLESHOOTING.md)
has more cases.

## Further reading

| Guide | What you will learn |
| --- | --- |
| [API reference](https://github.com/iauti/react-native-nitro-toolkit/blob/main/packages/media-meta/docs/API.md) | Every field, accepted URIs and ids, which reader runs |
| [Recipes](https://github.com/iauti/react-native-nitro-toolkit/blob/main/packages/media-meta/docs/RECIPES.md) | Upload checks, display size, picker assets, batches, time limits, Jest mocks |
| [Performance](https://github.com/iauti/react-native-nitro-toolkit/blob/main/packages/media-meta/docs/PERFORMANCE.md) | How the MP4/MOV reader works, measured times, how to run the benchmarks |
| [Alternatives](https://github.com/iauti/react-native-nitro-toolkit/blob/main/packages/media-meta/docs/ALTERNATIVES.md) | Expo modules and other packages compared |
| [Migration](https://github.com/iauti/react-native-nitro-toolkit/blob/main/packages/media-meta/docs/MIGRATION.md) | Move from `react-native-compressor`, `expo-media-library`, `expo-video`, `expo-image` |
| [Troubleshooting](https://github.com/iauti/react-native-nitro-toolkit/blob/main/packages/media-meta/docs/TROUBLESHOOTING.md) | Setup errors, each error code, missing location or date, slow reads |
| [Platform metadata](https://github.com/iauti/react-native-nitro-toolkit/blob/main/packages/media-meta/docs/PLATFORM-METADATA.md) | Research: what iOS and Android return, which permission each field needs |

Not supported: thumbnails and artwork, HDR transfer function, iCloud download
of `PHAsset` originals, and cancellation. A platform reader can block on a
broken file; wrap calls in your own timeout when the source is untrusted.

## Related packages

- [@nitro-toolkit/files](https://github.com/iauti/react-native-nitro-toolkit/tree/main/packages/files): read, write, stream, hash, copy and import local files.
- [@nitro-toolkit/compress](https://github.com/iauti/react-native-nitro-toolkit/tree/main/packages/compress): create and extract ZIP archives.
- [@nitro-toolkit/share](https://github.com/iauti/react-native-nitro-toolkit/tree/main/packages/share): share files with the system share sheet, and open them in another app.
- [@nitro-toolkit/media-saver](https://github.com/iauti/react-native-nitro-toolkit/tree/main/packages/media-saver): save files to Photos and MediaStore.
- [@nitro-toolkit/cookies](https://github.com/iauti/react-native-nitro-toolkit/tree/main/packages/cookies): read and clear the HTTP cookies of the app.

## License

MIT
