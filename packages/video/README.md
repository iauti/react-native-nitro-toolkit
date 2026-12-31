# @nitro-toolkit/video

Compress videos to H.264 and AAC in MP4 in React Native, with the hardware
encoder of the phone.

[![npm](https://img.shields.io/npm/v/@nitro-toolkit/video.svg)](https://www.npmjs.com/package/@nitro-toolkit/video)
[![CI](https://github.com/iauti/react-native-nitro-toolkit/actions/workflows/ci.yml/badge.svg)](https://github.com/iauti/react-native-nitro-toolkit/actions/workflows/ci.yml)
[![MIT](https://img.shields.io/badge/license-MIT-blue.svg)](https://github.com/iauti/react-native-nitro-toolkit/blob/HEAD/LICENSE)
![platforms](https://img.shields.io/badge/platforms-iOS%20%7C%20Android-lightgrey)

## Features

- One output format that plays everywhere: MP4 with H.264 video and AAC audio.
- Scale the longest side down to a limit, and set the video bit rate.
- Progress listeners, cancel, and typed error codes (`[video/…]`).
- iOS: AVFoundation. The compression holds a background task, so it continues
  for the time iOS gives after the app goes to the background.
- Android: [Media3 Transformer](https://developer.android.com/media/media3/transformer).
  It reads MP4, MOV, M4V, 3GP, F4V, MKV, WebM, MPEG-TS, FLV and AVI files.
  The hardware decoder comes first. On Unisoc chips, where one video unit both
  decodes and encodes, a software decoder comes first up to 1080p, so the CPU
  decodes while the hardware encodes.
- HDR sources are tone-mapped to SDR, so the H.264 output does not look washed out.

## Requirements

| | Version |
| --- | --- |
| React Native | New Architecture |
| `react-native-nitro-modules` | 0.37.x (`>=0.37.1 <0.38.0`) |
| iOS | React Native default (`min_ios_version_supported`) |
| Android minSdk | React Native default (library fallback: 23) |
| Expo | Development build. Expo Go is not supported. |

The Android library adds Media3 Transformer, Effect, ExoPlayer and DataSource
1.11.2 to the app.

## Installation

```bash
npm install @nitro-toolkit/video react-native-nitro-modules@0.37.1
cd ios && pod install
```

The package contains native code. Rebuild the app after you install it; a Metro
reload is not enough. In Expo, use `npx expo install` and a development build.

No permissions or configuration. The app must be able to read the source.

## Quick start

```ts
import { getVideoErrorCode, Video } from '@nitro-toolkit/video'

const compression = Video.createCompression({
  sourceUri: 'file:///…/clip.mov',
  maxSize: 1920, // longest side, in pixels
  bitRate: 6_000_000, // bits per second
})
const subscription = compression.addOnProgressListener((progress) => {
  console.log(Math.round(progress * 100), '%')
})
try {
  const video = await compression.start()
  console.log(video.uri, video.byteCount, video.width, video.height)
} catch (error) {
  if (getVideoErrorCode(error) === 'unsupported') {
    // No reader or decoder on this phone can read the file: upload the original.
  } else if (getVideoErrorCode(error) !== 'cancelled') {
    throw error
  }
} finally {
  subscription.remove()
}

// From a cancel button:
compression.cancel()
```

## API reference

### `Video.createCompression(options)`

```ts
createCompression(options: CompressionOptions): VideoCompression
```

Creates a compression. It does not start until you call `start`.

| Option | Type | Description |
| --- | --- | --- |
| `sourceUri` | `string` | The video. `file://` URI or absolute path; on Android also a `content://` URI. |
| `outputUri` | `string?` | Where to write the MP4 file, as a `file://` URI or absolute path. An existing file is replaced. When absent, a new file in the app's cache folder. |
| `maxSize` | `number?` | The largest width or height of the result, in pixels. A larger source is scaled down and keeps its aspect ratio; a smaller source keeps its size. |
| `bitRate` | `number` | The target video bit rate, in bits per second. |

Errors: `invalid-uri`, `invalid-options`, `unavailable` (Android).

### `VideoCompression`

| Member | Description |
| --- | --- |
| `start(): Promise<CompressedVideo>` | Starts the compression. Call it once. |
| `cancel(): void` | Stops it; `start` rejects with `cancelled` and the output file is deleted. Before `start` and after it settles, it does nothing. |
| `addOnProgressListener(listener): ListenerSubscription` | Calls `listener` with the part that is done, from 0 to 1, at most every 100 ms, on a native thread. `subscription.remove()` stops it. |
| `progress: number` | The last progress value. 1 after success. |

`CompressedVideo`: `uri` (`file://`), `byteCount`, `width` and `height` as the
video displays (after rotation; 0 for audio-only), `durationMs`.

Errors of `start`: `not-found`, `unsupported`, `failed`, `cancelled`,
`invalid-state`. After an error the output file is deleted.

### `getVideoErrorCode(error)`

```ts
getVideoErrorCode(error: unknown): VideoErrorCode | undefined
```

Returns the code of an error from this package, or `undefined` for any other value.

## Platform differences

| | iOS | Android |
| --- | --- | --- |
| Engine | AVAssetReader + AVAssetWriter | Media3 Transformer |
| Source formats | what AVFoundation reads: MP4, MOV, M4V, 3GP | MP4, MOV, M4V, 3GP, F4V, MKV, WebM, MPEG-TS, FLV, AVI |
| `content://` sources | `invalid-uri` | accepted |
| Background | holds a background task | keep the process alive yourself (foreground service) |
| Output size | as requested | as requested, unless the encoder does not support it; then the nearest size that it supports. `width` and `height` are read from the written file. |
| Portrait sources | stored with the source rotation | stored landscape with a rotation |

MPEG-1/2 program streams (`.mpg`), WMV and MXF have no reader on either
platform: `start` rejects with `unsupported` in under a second.

## Performance

10-second clips, longest side 1920, 6 Mbit/s, one file at a time, against
`react-native-compressor` 1.16.0 with the same settings
(`apps/example/src/bench/video-compress.bench.ts`, 2026-12-31).

| Source | Pixel 7a (Android 17) | vivo V2419 (Android 15) | iPhone SE 3 (iOS 26.6) |
| --- | --- | --- | --- |
| 1080p H.264 MP4, MOV, M4V, 3GP, F4V | 1.6–1.7 s (compressor 3.7–4.6 s) | 6.0–6.3 s (9.8–10.2 s) | 1.8 s (1.7–1.8 s; F4V `unsupported`) |
| 1080p H.264 FLV | 1.7 s (compressor fails) | 6.0 s (10.8 s) | `unsupported` |
| 1080p HEVC MOV | 1.6 s (3.9 s) | 5.4 s (7.5 s) | 1.8 s (1.7 s) |
| 4K H.264 MP4 | 3.4 s (5.9 s) | 10.1 s (10.6 s) | 1.8 s (1.8 s) |
| Portrait 4K HEVC MOV | 3.0 s (5.7 s) | 14.5 s (14.9 s) | 1.8 s (1.8 s) |
| AVI (MPEG-4 Part 2 + MP3) | 2.2 s (compressor fails) | 7.2 s (7.0 s) | `unsupported` (compressor fails too) |
| MKV, WebM, MPEG-TS | 1.7–1.9 s (compressor writes a file with no video track) | 5.3–6.6 s (same) | `unsupported` |

Android, two at a time, 10 files: 15 s on the Pixel and 49 s on the vivo,
against 18 s and 62 s one at a time.
Quality (SSIM against the source, vivo): 0.97 for MP4, MKV, WebM and 4K
sources, 0.93 for MPEG-TS and FLV. Media3 overshoots the bit rate a little:
8.0 MB against 7.6 MB from the compressor for the same 10 s at 6 Mbit/s.

## Errors

Every error message contains a code, for example `[video/unsupported] …`.
Read it with `getVideoErrorCode(error)`.

| Code | When |
| --- | --- |
| `invalid-uri` | the source or output is not a `file://` URI, an absolute path or (Android, source only) a `content://` URI |
| `invalid-options` | `bitRate` or `maxSize` is not a positive number |
| `invalid-state` | `start` was called a second time |
| `not-found` | the source does not exist, or the app may not read it |
| `unsupported` | no reader or decoder on this device can read the source (container, codec, damaged or empty file) |
| `failed` | the compression stopped with an error |
| `cancelled` | `cancel` stopped the compression |
| `unavailable` | Android: React Native is not running |

## Related packages

- [@nitro-toolkit/media-meta](https://github.com/iauti/react-native-nitro-toolkit/tree/HEAD/packages/media-meta#readme): read the size, duration and codecs of a video before you decide to compress it.
- [@nitro-toolkit/files](https://github.com/iauti/react-native-nitro-toolkit/tree/HEAD/packages/files#readme): move the result, and delete the original.

## License

MIT © IAUTI Labs
