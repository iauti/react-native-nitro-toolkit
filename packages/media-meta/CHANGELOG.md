# @nitro-toolkit/media-meta

## 0.2.2

### Patch Changes

- [#12](https://github.com/iauti/react-native-nitro-toolkit/pull/12) [`cf1c85b`](https://github.com/iauti/react-native-nitro-toolkit/commit/cf1c85b5aa7312be65620f2bc5df4b748be31916) Thanks [@gugell](https://github.com/gugell)! - files: Android `copy` uses `FileChannel.transferTo` and is about 2.7× faster for large files; content-URI imports and hashing read 64 KiB at a time. iOS `list` reads the attributes of all entries in one directory pass and no longer stats each entry again, so a listing of 300 files is several times faster.
  
  media-meta: on iOS, a file whose type the system does not know (such as MKV) no longer fails with `permission`.

## 0.2.1

### Patch Changes

- [#9](https://github.com/iauti/react-native-nitro-toolkit/pull/9) [`ed827cf`](https://github.com/iauti/react-native-nitro-toolkit/commit/ed827cf801d0c987b750e290f235b1747d39c40f) Thanks [@gugell](https://github.com/gugell)! - Complete README and TSDoc for every export: requirements, configuration, API reference, platform differences and error codes.

- [#10](https://github.com/iauti/react-native-nitro-toolkit/pull/10) [`2cd47ed`](https://github.com/iauti/react-native-nitro-toolkit/commit/2cd47ed4bc1e4bd81227965f70302498824e4974) Thanks [@gugell](https://github.com/gugell)! - Fix results found by testing real files on iOS and Android devices:
  
  - `video.frameRate` uses the presentation duration (edit list), so B-frame clips report 24 fps and not 23.5.
  - Fragmented MP4 files report duration, frame rate and bit rate on both platforms.
  - On iOS, `name` keeps the Unicode form of the URI or path you pass (NFC stays NFC).
  - On Android, FLAC reports `audio.codec: 'flac'`, and a file that ends inside its `moov` box rejects with `[media-meta/unreadable]`, as on iOS.

## 0.2.0

### Minor Changes

- [#6](https://github.com/iauti/react-native-nitro-toolkit/pull/6) [`86ba643`](https://github.com/iauti/react-native-nitro-toolkit/commit/86ba643d01c75395309c0d1f156c0dac40fdd021) Thanks [@gugell](https://github.com/gugell)! - Read photo, video and audio metadata from files and from the photo library.
