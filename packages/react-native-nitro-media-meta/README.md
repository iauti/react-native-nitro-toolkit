# react-native-nitro-media-meta

Read photo, video and audio metadata in React Native without decoding the
media. Built on [Nitro Modules](https://nitro.margelo.com).

```bash
npm install react-native-nitro-media-meta react-native-nitro-modules@0.37.1
```

Native code is included, so rebuild the app after installing (`pod install` on
iOS; `npx expo run:ios` or `run:android` in Expo). Expo Go cannot load it. Android needs
API 24 or higher. The package uses `java.time` for dates: below API 26, turn on
[core library desugaring](https://developer.android.com/studio/write/java8-support#library-desugaring)
in the app.

## Two sources, two costs

| Call | Reads | Cost | Needs |
| --- | --- | --- | --- |
| `MediaMeta.inspect(uri)` | file attributes + container header / EXIF block | opens the file, reads the header only | read access to the URI |
| `MediaMeta.inspectLibraryAsset(id)` | the media library's database row | no file I/O | library permission (iOS Photos, Android `READ_MEDIA_*`); Android photo picker URIs need none |

```ts
import { MediaMeta } from 'react-native-nitro-media-meta'

const info = await MediaMeta.inspect('file:///…/clip.mov')
info.kind // 'video'
info.durationMs // 12_480
info.video // { width: 1920, height: 1080, rotationDegrees: 90, frameRate: 30, codec: 'hevc', codecTag: 'hvc1' }
info.audio // { sampleRate: 44100, channelCount: 2, codec: 'aac', codecTag: 'mp4a' }
info.capturedAt // Date from QuickTime / EXIF metadata
info.location // { latitude, longitude, altitude? }

// The id a picker hands back: a PHAsset local identifier on iOS,
// a MediaStore or photo picker content:// URI on Android.
const asset = await MediaMeta.inspectLibraryAsset(pickedAsset.id)
asset?.displayWidth // orientation already applied
```

`width`/`height` in `inspect` results are the **stored** dimensions;
apply `rotationDegrees` for display (EXIF mirroring applies before the
rotation). `inspectLibraryAsset` returns `displayWidth`/`displayHeight`. For an
asset edited in Photos, the fields describe the edited version, except `name`.

## Accepted URIs

| | iOS | Android |
| --- | --- | --- |
| `file://…` and absolute paths | ✓ | ✓ |
| `content://…` (document providers, MediaStore, photo picker) | – | ✓ |
| `com.android.providers.media.documents` URIs in `inspectLibraryAsset` | – | ✓ (mapped to MediaStore) |
| `ph://` / `PHAsset` ids | use `inspectLibraryAsset` | – |

Errors reject the promise with a coded message. Read the code with
`getMediaMetaErrorCode`:

```ts
import { getMediaMetaErrorCode, MediaMeta } from 'react-native-nitro-media-meta'

const info = await MediaMeta.inspect(uri).catch((error) => {
  if (getMediaMetaErrorCode(error) === 'not-found') return undefined
  throw error
})
```

| Code | When |
| --- | --- |
| `invalid-uri` | the URI or id is not an accepted form |
| `not-found` | nothing exists at the URI |
| `permission` | the app may not read the URI or the library (Android with "Selected photos": rows outside the selection) |
| `unreadable` | the file exists but cannot be opened, or its audio/video header cannot be parsed |
| `timeout` | Android only: a content provider did not open the file in 60 seconds |
| `unavailable` | Android only: called before React Native's context exists |

## What each platform uses

| | iOS | Android |
| --- | --- | --- |
| Images | ImageIO `CGImageSourceCopyPropertiesAtIndex` (no pixel cache) | `BitmapFactory` bounds + androidx `ExifInterface` |
| MP4, MOV, M4A, 3GP | Shared C++ `moov` reader (one descriptor, `pread`) | Same C++ reader over JNI |
| Other audio / video, fragmented MP4 | `AVURLAsset` async key loading | `MediaMetadataRetriever` + `MediaExtractor` track formats |
| Library rows | `PHAsset` + `PHAssetResource` | `ContentResolver` query on MediaStore / picker URIs |

## Platform notes

- **Android location:** MediaStore redacts EXIF GPS unless the app holds
  `ACCESS_MEDIA_LOCATION`; with it, `inspect` asks MediaStore for the
  original. Photo picker URIs never carry location. The library does not
  declare the permission; add it to your manifest if you need it.
- **Android library rows** have no location (removed from MediaStore in
  Android 10); use `inspect` on the same URI.
- **Speed:** the C++ reader reads only the box headers and the `moov` box,
  so the cost does not grow with the file size. It falls back to the
  platform reader for anything it does not fully understand (fragmented MP4,
  HEIC/AVIF, damaged headers, provider pipes on Android). The platform readers
  return fewer fields; see [Which reader runs](https://github.com/iauti/react-native-nitro-toolkit/blob/HEAD/packages/react-native-nitro-media-meta/docs/API.md#which-reader-runs).
- **Threads:** both platforms read at most 4 files at the same time, so
  `Promise.all` over a gallery does not start one thread per file. Library
  rows have their own queue. On Android, `content://` files from other apps
  have a third one, so a slow provider does not block local files.
- **Placeholder dates:** containers without a creation time store 1904 or
  1970; both platforms report those as `capturedAt: undefined`.
- **iOS `byteCount` for library assets** comes from an undocumented
  `PHAssetResource` field. It is guarded and resolves `undefined` if Apple
  removes it.
- **Not in v1:** thumbnails/artwork, HDR transfer function, iCloud download of
  `PHAsset` originals, and cancellation. Android stops waiting for a content
  provider after 60 seconds, but a platform reader can still block on a broken
  file; wrap calls in your own timeout when the source is untrusted.

## Errors

Every rejection message holds a code in brackets, such as
`[media-meta/not-found]`. Read it with `getMediaMetaErrorCode`:

```ts
import { getMediaMetaErrorCode, MediaMeta } from 'react-native-nitro-media-meta'

const info = await MediaMeta.inspect(uri).catch((error) => {
  if (getMediaMetaErrorCode(error) === 'not-found') return undefined
  throw error
})
```

The codes are `invalid-uri`, `not-found`, `permission`, `unreadable`,
`timeout` and `unavailable`. The [API reference](https://github.com/iauti/react-native-nitro-toolkit/blob/HEAD/packages/react-native-nitro-media-meta/docs/API.md#errors)
tells when each one occurs.

## Further reading

The [documentation](https://github.com/iauti/react-native-nitro-toolkit/blob/HEAD/packages/react-native-nitro-media-meta/docs/README.md) has the API reference, recipes,
measured times against Expo and other packages, migration guides and
troubleshooting.
[docs/PLATFORM-METADATA.md](https://github.com/iauti/react-native-nitro-toolkit/blob/HEAD/packages/react-native-nitro-media-meta/docs/PLATFORM-METADATA.md) tells what iOS and
Android return for files, Photos/MediaStore rows and picker results, which
permission each field needs, and what each read costs.

## License

MIT
