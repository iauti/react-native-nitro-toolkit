# Alternatives

[Documentation](README.md) · [Quick start](../README.md)

Choose by the fields your app needs. The times below are medians in
milliseconds from [Performance](PERFORMANCE.md) (iOS simulator / Android
emulator). Check each project's version compatibility before you install it.

## Expo SDK

Expo has no module that only reads file metadata. Apps use the module that
owns the media type, and each one does more work than a metadata read.

| Need | Expo module and call | What it costs | media-meta |
| --- | --- | --- | --- |
| Video duration and size | [`expo-video`](https://docs.expo.dev/versions/latest/sdk/video/): `createVideoPlayer`, wait for `sourceLoad`, `release` | Creates a player and loads the asset: 16–19 ms | `inspect`: 0.4–1.5 ms |
| Image size | [`expo-image`](https://docs.expo.dev/versions/latest/sdk/image/): `Image.loadAsync`, read `width` and `height` | Decodes the full image: 72–92 ms for 12 MP | `inspect`: 0.6–0.7 ms |
| Library row | [`expo-media-library`](https://docs.expo.dev/versions/latest/sdk/media-library/): `new Asset(id)`, `getInfo()`, `getLocation()` | Same row: 3–8 ms. On iOS, `getInfo` on a photo prepares the full image for its `uri`: 67 ms for 12 MP, and an iCloud download when the photo is not on the device | `inspectLibraryAsset`: 3–5 ms, no `uri` |
| File size and dates | [`expo-file-system`](https://docs.expo.dev/versions/latest/sdk/filesystem/): `new File(uri).size`, `.modificationTime` | Cheap | Included in `inspect` |

What the Expo calls do not give you, and `inspect` does:

- Codec tags (`avc1`, `hvc1`, `mp4a`), the video rotation, and the audio
  sample rate and channel count.
- Capture date and location from the container or EXIF, for files outside
  the library.
- Image rotation as a separate field. `expo-image` returns the size after
  the EXIF rotation is applied; `inspect` returns the stored size and the
  rotation.

Keep the Expo module when you also play, show or edit the media. Then its
load is not extra work. Use media-meta when you only need the facts, for
example to check a file before an upload or to fill a list.

## Other packages

| Package | Consider it when… | Compared with media-meta |
| --- | --- | --- |
| [react-native-compressor](https://github.com/numandev1/react-native-compressor) | You already compress media with it | `getImageMetaData` is level with `inspect`. In the same run, `getVideoMetaData` is 4–8× slower on iOS and 13–27× slower on Android. It returns only size, duration, width, height and extension |
| [@mybigday/react-native-media-meta](https://github.com/mybigday/react-native-media-meta) | You maintain an app that already uses it | An old-architecture bridge module. It reads with AVFoundation and `MediaMetadataRetriever` and can return a thumbnail. It does not read library assets |
| [@react-native-camera-roll/camera-roll](https://github.com/react-native-cameraroll/react-native-cameraroll) | You list the gallery with it | Its `getPhotos` rows can include size, duration and location. Use `inspectLibraryAsset` for one asset by id |

## Where media-meta does not fit

- **Thumbnails, artwork or waveforms.** It returns facts, never pixels or
  samples. Use `expo-video-thumbnails` or `expo-image`.
- **Web.** It is a native module for iOS and Android.
- **Remote URLs.** It reads local files, content URIs and library ids. Download
  the file first.
- **Fields outside the struct**, such as HDR transfer function, chapters or
  every EXIF tag. Read them with a full metadata library.

To move from one of these packages, see the [migration guide](MIGRATION.md).
