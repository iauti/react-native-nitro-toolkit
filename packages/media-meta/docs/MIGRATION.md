# Migration

[Documentation](README.md) · [API reference](API.md) · [Alternatives](ALTERNATIVES.md)

Each section maps one existing API to this package. Check the differences
column before you replace a call: some values change meaning.

## From `react-native-compressor`

Keep `Video.compress` and `Image.compress`; only the metadata reads move.

```ts
// Before
const meta = await getVideoMetaData(path) // path without file://
// After
const info = await MediaMeta.inspect(uri) // file:// URI, path, or content:// (Android)
```

| `getVideoMetaData` | `MediaMeta.inspect` | Difference |
| --- | --- | --- |
| `duration` (seconds) | `durationMs` | Milliseconds |
| `width`, `height` | `video.width`, `video.height` | Encoded size. Apply `video.rotationDegrees` for display |
| `size` | `byteCount` | |
| `extension` | `name`, `mimeType` | No separate extension field |
| – | `video.codec`, `frameRate`, `bitRate`, `audio`, `capturedAt`, `location`, `tags` | New |

| `getImageMetaData` | `MediaMeta.inspect` | Difference |
| --- | --- | --- |
| `ImageWidth`, `ImageHeight` | `image.width`, `image.height` | Stored size |
| `Orientation` (EXIF 1–8) | `image.rotationDegrees`, `image.isMirrored` | Decoded into degrees and a mirror flag |
| `size` | `byteCount` | |
| `exif` (string map) | `capturedAt`, `location`, `tags.make/model/software` | Typed fields; the raw EXIF map is not returned |

A file without a video track: `getVideoMetaData` fails or returns zeros;
`inspect` resolves with `video: undefined`.

## From `expo-media-library`

For a gallery asset, the row read needs no file access:

```ts
// Before
const asset = new Asset(id)
const [info, location] = await Promise.all([asset.getInfo(), asset.getLocation()])
// After
const info = await MediaMeta.inspectLibraryAsset(asset.id) // iOS `ph://…` and Android `content://…` both work
```

| `expo-media-library` | `inspectLibraryAsset` | Difference |
| --- | --- | --- |
| `getInfo().width`, `height` | `displayWidth`, `displayHeight` | Same source: `PHAsset.pixelWidth` / MediaStore `WIDTH` |
| `getInfo().duration` (ms) | `durationMs` | |
| `getInfo().creationTime`, `modificationTime` (ms) | `capturedAt`, `modifiedAt` | `Date` |
| `getInfo().filename` | `name` | |
| `getInfo().mediaType` | `kind` | |
| `getInfo().isFavorite` | `isFavorite` | |
| `getInfo().uri` | – | Not returned. On iOS, `getInfo` gets a photo's URI by preparing the full image, and downloads it first when it is in iCloud |
| `getLocation()` | `location` | iOS only; on Android use `inspect` |
| `getExif()` | `inspect(uri)` | Typed fields from the file instead of a raw map |
| – | `byteCount`, `mimeType` | New |

Keep `expo-media-library` for what this package does not do: permissions,
queries, albums, saving and deleting.

## From `expo-video`

Do not create a player only to read the duration or the track size:

```ts
// Before
const player = createVideoPlayer(uri)
player.addListener('sourceLoad', ({ duration, availableVideoTracks }) => { /* … */ })
// After
const { durationMs, video } = await MediaMeta.inspect(uri)
```

| `sourceLoad` payload | `MediaMeta.inspect` | Difference |
| --- | --- | --- |
| `duration` (seconds) | `durationMs` | Milliseconds |
| `availableVideoTracks[0].size` | `video.width`, `video.height` | Encoded size plus `rotationDegrees` |
| `availableVideoTracks[0].frameRate`, `bitrate`, `mimeType` | `video.frameRate`, `bitRate`, `video.codec` | |
| `availableAudioTracks` | `audio` | Only the first audio track; no language |

Keep `expo-video` for playback, streaming URLs and subtitle tracks.

## From `expo-image`

`Image.loadAsync` decodes the image to give its size. `inspect` reads only the
header:

```ts
// Before
const image = await Image.loadAsync(uri)
const size = { width: image.width, height: image.height }
// After
const { image } = await MediaMeta.inspect(uri) // stored size + rotationDegrees
```

`expo-image` returns the size with the EXIF orientation applied. Swap
`width` and `height` when `rotationDegrees` is 90 or 270 to get the same
value.

## From `react-native-media-meta` (mybigday)

That package is an older bridge module. Its `get(path)`
reads with AVFoundation / `MediaMetadataRetriever` and can return a
thumbnail. Map its `duration`, `width` and `height` to `durationMs` and
`video.width`/`video.height`, and its `title`, `artist`, `album`, `make`, `model`
and `software` keys to `tags`. Its other tags, such as copyright, publisher,
language, genre and comment, have no equivalent here. This package does not make
thumbnails; use `expo-video-thumbnails` or `react-native-compressor`'s
`createVideoThumbnail`.
