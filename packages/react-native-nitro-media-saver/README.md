# react-native-nitro-media-saver

Save photos, videos and other files to Photos on iOS and to MediaStore on
Android. Built on
[Nitro Modules](https://nitro.margelo.com), part of the
[React Native Nitro Toolkit](https://github.com/iauti/react-native-nitro-toolkit).

```bash
npm install react-native-nitro-media-saver react-native-nitro-modules@0.37.1
```

Native code is included, so rebuild the app after installing. Expo apps need a
development build.

```ts
import { MediaSaver } from 'react-native-nitro-media-saver'

const id = await MediaSaver.saveFile({
  uri: 'file:///…/clip.mp4',
  collection: 'videos',
  album: 'Trips', // optional
})
```

The result is a `PHAsset` local identifier on iOS and a `content://` URI on Android.
`inspectLibraryAsset(id)` of
[react-native-nitro-media-meta](https://www.npmjs.com/package/react-native-nitro-media-meta)
reads it on iOS, and `inspect(id)` on Android. Both need their own read permission.

| `collection` | iOS | Android |
| --- | --- | --- |
| `images` | Photos | `Pictures/<album>` |
| `videos` | Photos | `Movies/<album>` |
| `audio` | rejects with `unsupported` | `Music/<album>` |
| `downloads` | rejects with `unsupported` | `Download/<album>` |

## Permissions

**iOS** asks for access on the first call. Add the text for the question to `Info.plist`:

- `NSPhotoLibraryAddUsageDescription` to save without an album.
- `NSPhotoLibraryUsageDescription` to save to an album. iOS shows albums only to an app
  with full access, so a limited selection is not enough.

In Expo, set them in `ios.infoPlist` of the app config. When a text is missing, the call
rejects with `permission`.

**Android** needs no permission from Android 10 (API 29). Older versions reject with
`unavailable`.

## Errors

The promise rejects with a coded message, for example `[media-saver/permission] …`.
Read the code with `getMediaSaverErrorCode(error)`:

| Code | When |
| --- | --- |
| `permission` | iOS only: no access to Photos, or the usage text is missing |
| `invalid-uri` | the URI has another scheme |
| `not-found` | the file does not exist |
| `invalid-album` | the album is empty; on Android also when it is not one folder name |
| `unsupported` | the collection does not accept the file |
| `unavailable` | Android 9 or older |
| `io` | a read or write failed |

## License

MIT © IAUTI Labs
