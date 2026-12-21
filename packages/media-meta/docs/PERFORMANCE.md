# Performance

[Documentation](README.md) · [Quick start](../README.md)

This page tells how a read works, what it costs, and how to measure it
yourself. For how other packages compare, see [Alternatives](ALTERNATIVES.md).

## How a read works

`inspect(uri)` does three things. It reads the file attributes (name, size,
modified date, type). It picks one reader from the type. It converts the
result to one `MediaInfo` struct. Nothing decodes pixels or audio samples.

| File type | Reader | When it returns nothing |
| --- | --- | --- |
| Image (JPEG, PNG, HEIC, WebP, …) | iOS: ImageIO header read. Android: `BitmapFactory` bounds plus `ExifInterface` | The image fields stay empty |
| Audio or video | Shared C++ reader: box headers and the `moov` box. It reads MP4, MOV, M4A and 3GP | iOS: AVFoundation. Android: `MediaMetadataRetriever` and `MediaExtractor`. MKV, WebM and MP3 always go here |
| Unknown | C++ reader, then the image reader, then the A/V reader | `kind: 'unknown'` |

### The C++ MP4/MOV reader

`cpp/IsoBmffReader.cpp` reads the top-level box headers until it finds
`moov`. Then it reads the `moov` box and nothing else. The `mdat` box (the
media samples) is skipped with one seek, so a 76 MB video costs the same as
a 0.5 s clip. The reader gets the duration, the track sizes and rotation,
the codec tags, the frame rate, the bit rate, the creation time and the
ISO 6709 location from `moov`.

A fragmented MP4 keeps its sample tables in a `moof` box per fragment. The
reader then also reads each `moof` box (a few KB) and skips each `mdat`, so
the cost grows with the number of fragments, not with the file size.

The reader returns nothing when it is not sure. Examples are a damaged
header, an unknown duration, more than 64 tracks, a `moov` or `moof` box
larger than 32 MB, and more than 65536 top-level boxes in a fragmented file.
A file that ends inside its `moov` box is truncated: `inspect` rejects it
with `unreadable` on both platforms. The limits keep a hostile file from
using much memory. Then the platform reader runs. It is slower, and it returns
less on Android: no `codecTag`, `make`, `model` or `software`. Its `bitRate` is
the platform's estimate.

iOS and Android compile the same source, so both platforms return the same
values for the same file when this reader reads it.

`tests/cpp/IsoBmffReaderTest.cpp` runs the reader with AddressSanitizer and
UndefinedBehaviorSanitizer on the fixtures and on damaged copies of them
(`bun run test:cpp`).

### Threads

- **iOS:** One hop to a queue that runs 4 reads at a time (QoS
  `userInitiated`) reads the attributes and then the C++ reader or ImageIO.
  Only the fallback to AVFoundation leaves this queue: AVFoundation loads
  asynchronously on its own threads, without this limit. Library reads
  (`inspectLibraryAsset`) run one at a time on their own queue.
- **Android:** Local files and MediaStore files run on 4 threads, `content://`
  files from other apps and from the photo picker on 4 other threads, and
  library reads on 2. A provider that does not answer cannot block the
  other two.

`Promise.all` over a full gallery does not start one thread per file. The
calls wait for a free thread.

## Measured times

All times are medians in milliseconds, measured from JavaScript. Each run waits
for the Promise. A row has 30 runs, and a "new copy" row has 10. The readers of
one file alternate: each does half of its runs in the first round and half in a
second round in reverse order, so that warm-up does not favour one of them.

These numbers come from a simulator and an emulator on a shared development Mac.
The same row changed by up to 3× between runs, and all readers moved together.
Use the numbers as ratios inside one table, not as device times. iOS cells from
`expo-vs-media-meta.bench.ts` give two runs.

- **iOS:** iPhone 16 Pro simulator, iOS 18.5, build with `-Os` for C++ and
  `-O` for Swift.
- **Android:** arm64 emulator, API 33, debug build, so the Kotlin code is not
  optimized.

### Video files

From `expo-vs-media-meta.bench.ts`:

| Read | iOS | Android |
| --- | ---: | ---: |
| `expo-video`: player until `sourceLoad`, 0.5 s clip | 17.9–18.2 | 15.8 |
| media-meta `inspect`, 0.5 s clip | 1.1–1.5 | 0.46 |
| `expo-video`, 76 MB video | 17.8–18.6 | 16.6 |
| media-meta `inspect`, 76 MB video | 0.8–1.5 | 0.43 |

From `fs-and-meta.bench.ts`, a separate run:

| Read | iOS | Android |
| --- | ---: | ---: |
| `react-native-compressor` `getVideoMetaData`, 0.5 s clip | 2.94 | 5.41 |
| media-meta `inspect`, 0.5 s clip | 0.38 | 0.43 |
| `react-native-compressor`, 76 MB video | 3.73 | 13.6 |
| media-meta `inspect`, 76 MB video | 1.03 | 0.50 |

### Image files

| Read | iOS | Android |
| --- | ---: | ---: |
| `expo-image` `Image.loadAsync`, 16×8 JPEG | 1.6–1.9 | 1.12 |
| `react-native-compressor` `getImageMetaData`, 16×8 JPEG | 0.8–2.2 | 1.45 |
| media-meta `inspect`, 16×8 JPEG | 2.1–3.5 | 1.55 |
| `expo-image`, 12 MP JPEG, new copy | 72–86 | 91.8 |
| `react-native-compressor`, 12 MP JPEG, new copy | 0.6–0.8 | 1.83 |
| media-meta `inspect`, 12 MP JPEG, new copy | 0.6–0.7 | 0.64 |

A "new copy" row reads a fresh copy of the file in each run, so no reader gets an
image it decoded before. The copy stays in the system's page cache, so the row
does not measure a read from storage.

`expo-image` decodes the full image to learn its size, so its cost grows
with the pixel count. The two header readers do not. For a very small image there
is almost nothing to decode, and media-meta is not faster: in one of the two iOS
runs it was the slowest of the three.

### Library assets

| Read | iOS | Android |
| --- | ---: | ---: |
| `expo-media-library` `getInfo` + `getLocation`, clip | 5.3–5.6 | 3.33 |
| media-meta `inspectLibraryAsset`, clip | 5.2–5.4 | 2.97 |
| `expo-media-library`, 76 MB video | 7.0–8.1 | 3.63 |
| media-meta, 76 MB video | 4.3–5.2 | 2.97 |
| `expo-media-library`, 12 MP photo | 67 | 3.49 |
| media-meta, 12 MP photo | 4.2–5.1 | 3.07 |

Both packages query the same Photos or MediaStore row, so most rows are
level. On iOS, `getInfo` also returns a file URI. For a photo, it gets that
URI from `requestContentEditingInput` with network access allowed: Photos
prepares the full image, and downloads it first when it is in iCloud.
media-meta does not return a URI and reads only the library database.

## Run the benchmarks

The benchmarks are in `apps/example/src/bench/`. They write their results to
the app's documents folder (iOS `Documents/`, Android `files/`).

1. Build the example app. On iOS, measure an optimized build: a Debug build
   compiles the C++ reader without optimization.

   ```sh
   xcodebuild -workspace ios/NitroFileToolkitExample.xcworkspace \
     -scheme NitroFileToolkitExample -configuration Debug \
     -sdk iphonesimulator -destination 'generic/platform=iOS Simulator' \
     GCC_OPTIMIZATION_LEVEL=s SWIFT_OPTIMIZATION_LEVEL=-O \
     SWIFT_COMPILATION_MODE=wholemodule build
   ```

2. Optional: put a large video and a large photo at
   `<temporary>/bench-input/large.mp4` and `large.jpg` (iOS `tmp/`, Android
   `cache/Temporary/` in the app container). Their rows are skipped when the
   files are absent.
3. Give library access before the run, because a permission prompt blocks
   it. See the header of `expo-vs-media-meta.bench.ts`.
4. Run one file:

   ```sh
   cd apps/example
   bun run bench -- --harnessRunner ios src/bench/expo-vs-media-meta.bench.ts
   bun run bench -- --harnessRunner ios src/bench/fs-and-meta.bench.ts
   ```

The library benchmark adds assets to the Photos library or MediaStore and
does not delete them, because both platforms ask the user before a delete.
Use a simulator or emulator that you can erase.
