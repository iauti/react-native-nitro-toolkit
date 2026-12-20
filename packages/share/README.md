# @nitro-toolkit/share

Share files with the system share sheet, and open files in other apps, in React
Native.

[![npm](https://img.shields.io/npm/v/@nitro-toolkit/share.svg)](https://www.npmjs.com/package/@nitro-toolkit/share)
[![CI](https://github.com/iauti/react-native-nitro-toolkit/actions/workflows/ci.yml/badge.svg)](https://github.com/iauti/react-native-nitro-toolkit/actions/workflows/ci.yml)
[![MIT](https://img.shields.io/badge/license-MIT-blue.svg)](https://github.com/iauti/react-native-nitro-toolkit/blob/HEAD/LICENSE)
![platforms](https://img.shields.io/badge/platforms-iOS%20%7C%20Android-lightgrey)

## Features

- Share one or more files with the native share sheet, with an optional subject
  for mail apps.
- Open a file: a Quick Look preview on iOS, the app the person chooses on Android.
- Know the result on iOS: `completed` or `dismissed`.
- Android: a built-in, non-exported `FileProvider`. The other app can read only the
  files of one call. No app configuration.
- Typed error codes (`[share/…]`), including `no-app` when nothing can open a file.

## Requirements

| | Version |
| --- | --- |
| React Native | New Architecture |
| `react-native-nitro-modules` | 0.37.x (`>=0.37.1 <0.38.0`) |
| iOS | React Native default (`min_ios_version_supported`) |
| Android minSdk | React Native default (library fallback: 23) |
| Expo | Development build. Expo Go is not supported. |

## Installation

```bash
npm install @nitro-toolkit/share react-native-nitro-modules@0.37.1
cd ios && pod install
```

The package contains native code. Rebuild the app after you install it; a Metro
reload is not enough. In Expo, use `npx expo install` and a development build
(`npx expo run:ios` / `npx expo run:android`).

### Permissions / configuration

**iOS:** no configuration. The package needs no Info.plist key. The share sheet
can offer **Save Image** and **Save Video**, which write to Photos: add
`NSPhotoLibraryAddUsageDescription` to Info.plist if your app shares images or
videos.

**Android:** no configuration. The manifest merger adds this provider to your app:

```xml
<provider
  android:name="com.margelo.nitro.share.ShareFileProvider"
  android:authorities="${applicationId}.nitroshare.fileprovider"
  android:exported="false"
  android:grantUriPermissions="true" />
```

It has its own class, so it does not conflict with the `FileProvider` of your app
or of another library. Its paths (`res/xml/nitro_share_paths.xml`) cover:

| Path element | Directory |
| --- | --- |
| `files-path` | `context.filesDir` |
| `cache-path` | `context.cacheDir` |
| `external-files-path` | `context.getExternalFilesDir(null)` |
| `external-cache-path` | `context.externalCacheDir` |
| `external-path` | the root of shared external storage |

A `file://` URI or path outside these directories rejects with `invalid-uri`.
Your app still needs read access to the file itself. The other app gets a
temporary read grant for the files of one call only. Keep the files on disk until
the other app has read them.

## Quick start

```ts
import { FileSharing, getShareErrorCode } from '@nitro-toolkit/share'

const outcome = await FileSharing.shareFiles({
  uris: ['file:///…/Documents/report.pdf'],
  subject: 'Report',
})
// iOS: 'completed' or 'dismissed'. Android: 'unknown'.

try {
  await FileSharing.openFile({ uri: 'file:///…/Documents/report.pdf' })
} catch (error) {
  if (getShareErrorCode(error) !== 'no-app') throw error
  // No installed app opens this type.
}
```

Use `await` inside `try`/`catch`, not `.catch()`: on iOS, input errors
(`invalid-uri`, `not-found`) throw synchronously from the call.

## API reference

### `FileSharing.shareFiles(options)`

```ts
shareFiles(options: ShareFilesOptions): Promise<ShareOutcome>
```

Opens the system share sheet with one or more files.

| Option | Type | Description |
| --- | --- | --- |
| `uris` | `string[]` | Files to share. At least one. `file://` URIs or absolute paths; on Android also `content://` URIs. |
| `title` | `string?` | Android: title of the app chooser. iOS: ignored. |
| `subject` | `string?` | Subject for targets that have one, such as mail apps. |

Returns `ShareOutcome`:

- `completed`: the person finished an action (iOS).
- `dismissed`: the person closed the sheet or cancelled the action (iOS).
- `unknown`: the chooser is open (Android, always).

iOS resolves when the sheet closes. On iPad the sheet is a popover in the center of
the screen. Android resolves when the chooser opens, and uses the narrowest MIME
type that covers all files (`image/png` + `image/jpeg` gives `image/*`).

Errors: `invalid-uri`, `not-found`, `unavailable`.

### `FileSharing.openFile(options)`

```ts
openFile(options: OpenFileOptions): Promise<void>
```

Opens a file for viewing. Resolves when the preview or the other app opens.

| Option | Type | Description |
| --- | --- | --- |
| `uri` | `string` | File to open. `file://` URI or absolute path; on Android also a `content://` URI. |
| `mimeType` | `string?` | Overrides the type. Without it, the type comes from the file extension, or from the content provider for a `content://` URI. |

iOS shows a Quick Look preview with a share button inside your app. For a type
without a preview, it shows the list of apps that can open the file. Android starts
the app that the person chooses for the type.

Errors: `invalid-uri`, `not-found`, `no-app`, `unavailable`.

### `getShareErrorCode(error)`

```ts
getShareErrorCode(error: unknown): ShareErrorCode | undefined
```

Returns the code of an error from this package, or `undefined` for any other value.

### Types

`FileSharer` (type of `FileSharing`), `ShareFilesOptions`, `ShareOutcome`,
`OpenFileOptions`, `ShareErrorCode`.

## Platform differences

| | iOS | Android |
| --- | --- | --- |
| `shareFiles` resolves | when the sheet closes: `completed` or `dismissed` | when the chooser opens: `unknown` |
| `openFile` shows | a Quick Look preview in the app; types without a preview get the list of apps | the app the person chooses |
| `content://` URIs | `invalid-uri` | accepted |
| `title` | ignored | title of the chooser |
| Input errors (`invalid-uri`, `not-found`) | thrown synchronously | promise rejects |
| Allowed `file://` locations | any readable file | the `FileProvider` paths above |

## Errors

Every error message contains a code, for example `[share/no-app] no app can open
report.xyz`. Read it with `getShareErrorCode(error)`.

| Code | When |
| --- | --- |
| `invalid-uri` | `uris` is empty, a URI has another scheme, or (Android) a file is outside the `FileProvider` paths |
| `not-found` | a file does not exist |
| `no-app` | no installed app can open the file (`openFile`) |
| `unavailable` | iOS: the app has no visible window, or the share action failed. Android: React Native is not running. |

## Troubleshooting

- **`invalid-uri` on Android for an existing file:** the file is outside the
  `FileProvider` paths. Copy it to the cache or files directory first.
- **The other app shows an empty or broken file:** the file was deleted or
  replaced before the other app read it. On Android, `shareFiles` resolves when the
  chooser opens, not when the other app finishes.
- **The app crashes on Save Image / Save Video (iOS):** add
  `NSPhotoLibraryAddUsageDescription` to Info.plist.

## Related packages

- [@nitro-toolkit/files](https://github.com/iauti/react-native-nitro-toolkit/tree/HEAD/packages/files#readme): read, write, and manage local files.
- [@nitro-toolkit/media-meta](https://github.com/iauti/react-native-nitro-toolkit/tree/HEAD/packages/media-meta#readme): read duration, size, codecs, and capture data of media files.
- [@nitro-toolkit/compress](https://github.com/iauti/react-native-nitro-toolkit/tree/HEAD/packages/compress#readme): create and extract ZIP archives.
- [@nitro-toolkit/media-saver](https://github.com/iauti/react-native-nitro-toolkit/tree/HEAD/packages/media-saver#readme): save files to Photos and MediaStore.
- [@nitro-toolkit/cookies](https://github.com/iauti/react-native-nitro-toolkit/tree/HEAD/packages/cookies#readme): read and clear the HTTP cookies of `fetch`.

## License

MIT © IAUTI Labs
