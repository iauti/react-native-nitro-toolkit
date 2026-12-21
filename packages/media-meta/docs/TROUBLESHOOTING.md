# Troubleshooting

[Documentation](README.md) · [API reference](API.md)

## The app crashes on import, or `MediaInspector` is not found

The native code is not in the app binary.

- Rebuild the app after you install the package (`expo run:ios` /
  `expo run:android`, or `pod install` and a new Xcode/Gradle build). A
  JavaScript reload or an OTA update does not add native code.
- Install `react-native-nitro-modules` too. It is a peer dependency.
- Expo Go cannot load it. Use a development build.

## `[media-meta/invalid-uri]`

- iOS accepts only `file://` URIs and absolute paths in `inspect`. For a
  Photos asset, call `inspectLibraryAsset` with its id, or get a file URI
  for it first.
- `http(s)://` URIs are not read on either platform. Download the file first.
- Android `inspectLibraryAsset` accepts only media URIs (`content://media/…`,
  picker and media documents URIs).

## `[media-meta/permission]`

- **iOS library:** the user has not granted Photos access. Request it with
  your picker or media library package, then call again.
- **Android library:** the app needs `READ_MEDIA_IMAGES` / `READ_MEDIA_VIDEO`
  / `READ_MEDIA_AUDIO` (Android 13+) or `READ_EXTERNAL_STORAGE` (older) for
  MediaStore URIs. Photo picker URIs need none.
- **Android "Selected photos":** with partial access, assets outside the
  selection reject with this code. On iOS they resolve `undefined`.
- **Android, full access missing:** MediaStore hides a row the app may not read.
  The package cannot tell it from a deleted row, so both reject with this code.
- **Android document URIs:** a URI from a picker is valid only for the
  activity that got it, unless you took a persistable permission.

## `[media-meta/unreadable]`

The file exists, but the reader cannot use it:

- It is a directory or another non-regular file.
- Its attributes cannot be read, or (Android) the provider returns no file
  for the URI.
- Its extension says audio or video, but neither the C++ reader nor the
  platform reader can parse it. The file can be truncated, still being
  written, or encrypted (DRM).
- It is an MP4, MOV or M4A file that ends inside its `moov` box (the header),
  such as an interrupted download.

A file with an unknown extension that is not media does not reject; it
resolves with `kind: 'unknown'`.

## `[media-meta/timeout]`

Android only. The app that serves a `content://` URI did not open the file in
60 seconds. This is common for a cloud file on a slow network. Try again, or ask
the user to download the file first.

## `[media-meta/unavailable]`

Android only. The call came before React Native created its application
context, for example from a headless task that starts very early. Call again
after the app has started.

## Location is missing

- **Android:** MediaStore removes GPS data from the bytes unless the app holds
  `ACCESS_MEDIA_LOCATION`. See [the recipe](RECIPES.md#read-the-capture-location-on-android).
- **Android library rows** have no location field. Use `inspect` on the same
  URI.
- **Android photo picker URIs** never carry the location.
- **iOS copies:** a file the user shares or exports can lose its location if
  they turned it off in the share options.
- The camera did not record one (location off, or a screenshot).

## `capturedAt` is missing

- Many files have no capture date: screenshots, downloads, files exported by
  editors. `modifiedAt` is then the best guess.
- Containers without a date store 1904-01-01 or 1970-01-01. The package treats
  any date before 1971 as a placeholder and leaves `capturedAt` out.

## The numbers differ between iOS and Android

- For MP4, MOV, M4A and 3GP files both platforms use the same C++ reader, so
  the values match.
- Other formats use the platform readers. Their `bitRate` and `codecTag` can
  differ, and Android gives no `codecTag`: see the
  [API reference](API.md#videotrackinfo).
- `inspect` gives the stored size; `inspectLibraryAsset` gives the display
  size. For a portrait video they are swapped.

## A read is slow

- A fragmented MP4 (common for files from some screen recorders and web
  downloads) keeps its sample tables in one `moof` box per fragment. The C++
  reader reads each of them, so a file with thousands of fragments takes
  longer. It still does not read or decode samples.
- Android `content://` URIs from cloud providers can download the file before
  the read. See [Put a time limit on an untrusted source](RECIPES.md#put-a-time-limit-on-an-untrusted-source).
- Measure a Release build. A Debug build compiles the C++ reader without
  optimization. See [Performance](PERFORMANCE.md).
