# API reference

[Documentation](README.md) · [Package README](../README.md) · [Recipes](RECIPES.md)

The package exports one runtime object, `MediaMeta`, one helper,
`getMediaMetaErrorCode`, and the types below. The contracts are the
[Nitro spec](../src/specs/MediaInspector.nitro.ts) and the
[type files](../src/types). Fields marked `?` can be missing.

```ts
import { getMediaMetaErrorCode, MediaMeta } from '@nitro-toolkit/media-meta'
import type { LibraryAssetInfo, MediaInfo } from '@nitro-toolkit/media-meta'
```

`MediaMeta` is created when the module is imported. Import it only in a
native React Native app (not on web, not in Jest without a mock).

## Methods

| Method | Result | Reads | Cost |
| --- | --- | --- | --- |
| `inspect(uri: string)` | `Promise<MediaInfo>` | File attributes, then the container header or the EXIF block | Opens the file. Reads only the header, not the samples or pixels |
| `inspectLibraryAsset(id: string)` | `Promise<LibraryAssetInfo \| undefined>` | The media library's database row | No file I/O |

Both methods run on native worker threads. The JS thread does not wait.
Many calls at once are safe: iOS reads at most 4 files at the same time;
Android reads at most 4 local files and 4 files served by other apps at the
same time. The other calls wait. See [Threads](PERFORMANCE.md#threads).

### `inspect(uri)`

Accepted `uri` values:

| Form | iOS | Android |
| --- | --- | --- |
| `file://…` | ✓ | ✓ |
| Absolute path (`/…`) | ✓ | ✓ |
| `content://…` (document providers, MediaStore, photo picker) | – | ✓ |

A readable file that is not media resolves with `kind: 'unknown'` and only the
file fields. A damaged image does the same. A file whose type says audio or
video, but whose header cannot be parsed, rejects with `unreadable`.

It rejects with:

| Code | When |
| --- | --- |
| `invalid-uri` | The URI is not one of the forms above |
| `not-found` | Nothing exists at the URI |
| `permission` | The app may not read the URI |
| `unreadable` | The file exists but cannot be opened (not a regular file, attributes unreadable, or an Android provider returns no file), or its type says audio or video but no reader can parse its header |
| `timeout` | Android only: a content provider did not open the file in 60 seconds |
| `unavailable` | Android only: called before React Native's application context exists |

### `inspectLibraryAsset(id)`

Accepted `id` values:

| Form | Platform |
| --- | --- |
| `PHAsset` local identifier (`ED7AC36B-…/L0/001`) | iOS |
| `ph://<local identifier>` (`expo-media-library` `Asset.id`) | iOS |
| MediaStore URI (`content://media/external/…`) | Android |
| Photo picker URI (`content://media/picker/…`) | Android |
| Media documents URI (`content://com.android.providers.media.documents/…`) | Android, mapped to MediaStore |

It resolves `undefined` when the library has no asset with this id. It
rejects with:

| Code | When |
| --- | --- |
| `invalid-uri` | Android: `id` is not a media URI, or MediaStore has no table for it |
| `permission` | The app cannot read the library. With limited access ("Selected photos"), an asset outside the selection rejects on Android and resolves `undefined` on iOS. Photo picker URIs need no permission |
| `unreadable` | Android: the library did not answer |
| `unavailable` | Android only: called before React Native's application context exists |

## `MediaInfo`

| Field | Type | Notes |
| --- | --- | --- |
| `uri` | `string` | As passed in |
| `name?` | `string` | File or display name |
| `mimeType?` | `string` | From the provider or the file extension |
| `byteCount?` | `number` | Size in bytes. Missing when a `content://` provider reports no size |
| `modifiedAt?` | `Date` | When the file was last modified |
| `kind` | `MediaKind` | `'image'`, `'video'`, `'audio'` or `'unknown'`. A video with sound is `'video'` |
| `capturedAt?` | `Date` | From EXIF or container metadata. Placeholder dates (1904, 1970) are left out |
| `location?` | `GeoLocation` | From EXIF GPS or the QuickTime ISO 6709 tag. See [Android location](TROUBLESHOOTING.md#location-is-missing) |
| `durationMs?` | `number` | Milliseconds. Audio and video |
| `bitRate?` | `number` | Bits per second. C++ reader: sum of each track's sample bytes over its duration. Fallback: the tracks' estimated rates on iOS, the container's value on Android |
| `image?` | `ImageInfo` | When `kind` is `'image'` |
| `video?` | `VideoTrackInfo` | First video track |
| `audio?` | `AudioTrackInfo` | First audio track |
| `tags` | `MediaTags` | Always present; its fields are optional |

`kind` tells which track fields can be present:

| `kind` | `image` | `video` | `audio` |
| --- | --- | --- | --- |
| `'image'` | present | – | – |
| `'video'` | – | present; missing only when Android cannot read the track's size | present when the file has sound |
| `'audio'` | – | – | present |
| `'unknown'` | – | – | – |

TypeScript does not narrow them from `kind`: the Nitro code generator has no
single-value string types, so the spec cannot be a discriminated union. Check
the field itself, such as `if (info.video)`.

### `ImageInfo`

| Field | Type | Notes |
| --- | --- | --- |
| `width`, `height` | `number` | Pixels. Stored size, before rotation |
| `rotationDegrees` | `number` | Degrees clockwise: 0, 90, 180 or 270, from the EXIF orientation. 0 without an orientation tag |
| `isMirrored` | `boolean` | Horizontal mirror; it applies before the rotation |

Display size: swap `width` and `height` when `rotationDegrees` is 90 or 270.

### `VideoTrackInfo`

| Field | Type | Notes |
| --- | --- | --- |
| `width`, `height` | `number` | Pixels. Encoded size, before rotation. A pixel aspect ratio (anamorphic video) is not applied |
| `rotationDegrees` | `number` | Degrees clockwise: 0, 90, 180 or 270, from the track matrix. A mirror is not reported |
| `frameRate?` | `number` | Average frames per second. C++ reader: sample count over the edit list's duration (ffprobe's stream duration), or over the sample durations when there is no edit list or the edit trims the track. Fallback: the nominal rate on iOS; the container's stated rate on Android. Missing on Android for MKV, WebM and AVI |
| `codec` | `VideoCodec` | `'h264'`, `'hevc'`, `'av1'`, `'vp8'`, `'vp9'`, `'prores'`, `'mpeg4'`, `'h263'` or `'other'` |
| `codecTag?` | `string` | Four-character code. C++ reader: the sample-entry code (`avc1`, `hvc1`) on both platforms. Fallback: the AVFoundation code on iOS, missing on Android |

Dolby Vision tracks map to their base codec: `dvav`/`dva1` → `'h264'`,
`dvh1`/`dvhe` → `'hevc'`, `dav1` → `'av1'`.

### `AudioTrackInfo`

| Field | Type | Notes |
| --- | --- | --- |
| `sampleRate?` | `number` | Hertz (samples per second), such as 44100 |
| `channelCount?` | `number` | Channels: 1 for mono, 2 for stereo |
| `codec` | `AudioCodec` | `'aac'`, `'mp3'`, `'opus'`, `'vorbis'`, `'flac'`, `'alac'`, `'pcm'`, `'ac3'`, `'eac3'`, `'amr'` or `'other'` |
| `codecTag?` | `string` | Four-character code. C++ reader: the sample-entry code (`mp4a`, `sowt`) on both platforms. Fallback: the Core Audio code on iOS, missing on Android |

### `MediaTags`

`title?`, `artist?`, `album?`, `make?`, `model?`, `software?` — all `string`.
Music tags come from ID3, iTunes items or QuickTime user data. `make`,
`model` and `software` come from EXIF or QuickTime metadata (iPhone videos
write them as `com.apple.quicktime.*` keys). The Android fallback reader has no
`make`, `model` and `software`.

### `GeoLocation`

`latitude` (positive is north) and `longitude` (positive is east) in WGS 84
degrees, `altitude?` in meters above sea level.

## `LibraryAssetInfo`

| Field | Type | Notes |
| --- | --- | --- |
| `id` | `string` | As passed in |
| `kind` | `MediaKind` | |
| `name?` | `string` | Original file name, such as `IMG_0042.HEIC` |
| `mimeType?` | `string` | |
| `byteCount?` | `number` | Size in bytes. iOS reads an undocumented Photos field; missing if Apple removes it. For an iCloud-only asset it is the cloud size |
| `displayWidth?`, `displayHeight?` | `number` | Pixels, orientation already applied. Missing for Android photo picker URIs below API 34, and when MediaStore has no size |
| `durationMs?` | `number` | Milliseconds. Videos and audio |
| `capturedAt?` | `Date` | iOS: the asset's creation date. Android: MediaStore `DATE_TAKEN` |
| `modifiedAt?` | `Date` | iOS: when Photos last changed the asset. Android: the file's modification time that MediaStore records |
| `location?` | `GeoLocation` | iOS only. Android removed it from MediaStore; use `inspect` on the same URI |
| `isFavorite?` | `boolean` | Missing for Android photo picker URIs and below Android 11 (API 30) |

On iOS, an asset edited in Photos describes the edited version, except `name`:
it stays the name of the original file.

## Errors

A rejected promise carries an `Error` whose message contains
`[media-meta/<code>]`. The native layer can put text before it, so do not
match the start of the message. Use the helper:

```ts
function getMediaMetaErrorCode(error: unknown): MediaMetaErrorCode | undefined

type MediaMetaErrorCode = 'invalid-uri' | 'not-found' | 'permission' | 'unreadable' | 'timeout' | 'unavailable'
```

It returns `undefined` for any error that does not come from this package.

## Which reader runs

| File | iOS | Android |
| --- | --- | --- |
| JPEG, HEIC, PNG, WebP, DNG… | ImageIO properties (no pixel decode) | `BitmapFactory` bounds + androidx `ExifInterface` |
| MP4, MOV, M4A, 3GP, fragmented MP4 | Shared C++ `moov` reader | Same C++ reader over JNI |
| Other audio/video, damaged MP4 headers | `AVURLAsset` | `MediaMetadataRetriever` + `MediaExtractor` |
| MP4 that ends inside its `moov` box | Rejects `unreadable` | Rejects `unreadable` |
| Unknown extension | C++ reader, then ImageIO, then AVFoundation | C++ reader, then image reader, then A/V reader |

See [Performance](PERFORMANCE.md) for how the C++ reader works and what it
costs.
