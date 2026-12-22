# @nitro-toolkit/files

## 0.2.2

### Patch Changes

- [#12](https://github.com/iauti/react-native-nitro-toolkit/pull/12) [`cf1c85b`](https://github.com/iauti/react-native-nitro-toolkit/commit/cf1c85b5aa7312be65620f2bc5df4b748be31916) Thanks [@gugell](https://github.com/gugell)! - files: Android `copy` uses `FileChannel.transferTo` and is about 2.7× faster for large files; content-URI imports and hashing read 64 KiB at a time. iOS `list` reads the attributes of all entries in one directory pass and no longer stats each entry again, so a listing of 300 files is several times faster.
  
  media-meta: on iOS, a file whose type the system does not know (such as MKV) no longer fails with `permission`.

## 0.2.1

### Patch Changes

- [#9](https://github.com/iauti/react-native-nitro-toolkit/pull/9) [`ed827cf`](https://github.com/iauti/react-native-nitro-toolkit/commit/ed827cf801d0c987b750e290f235b1747d39c40f) Thanks [@gugell](https://github.com/gugell)! - Complete README and TSDoc for every export: requirements, configuration, API reference, platform differences and error codes.

- [#10](https://github.com/iauti/react-native-nitro-toolkit/pull/10) [`2cd47ed`](https://github.com/iauti/react-native-nitro-toolkit/commit/2cd47ed4bc1e4bd81227965f70302498824e4974) Thanks [@gugell](https://github.com/gugell)! - Fix text edge cases found by testing on iOS and Android devices:
  
  - On Android, `writeText` keeps text after a U+0000 character. Before it was cut at the first U+0000.
  - On iOS, `readText` with `utf-16le` or `utf-16be` rejects a file with an odd byte count with `[file-toolkit/invalid-operation]`, as on Android.
  - On iOS, `readText` accepts a `maxByteCount` up to `2n ** 63n - 1n`.

## 0.2.0

### Minor Changes

- [#8](https://github.com/iauti/react-native-nitro-toolkit/pull/8) [`f8ead99`](https://github.com/iauti/react-native-nitro-toolkit/commit/f8ead996ef74483c14ec213fa7a0ee9a207b5487) Thanks [@gugell](https://github.com/gugell)! - The package moved from `react-native-nitro-filetoolkit` to `@nitro-toolkit/files`. Replace the dependency and the imports.

- [#6](https://github.com/iauti/react-native-nitro-toolkit/pull/6) [`86ba643`](https://github.com/iauti/react-native-nitro-toolkit/commit/86ba643d01c75395309c0d1f156c0dac40fdd021) Thanks [@gugell](https://github.com/gugell)! - Add the `base64` encoding to `readText` and `writeText`, and add `fetchBase64(url)`.

- [#6](https://github.com/iauti/react-native-nitro-toolkit/pull/6) [`86ba643`](https://github.com/iauti/react-native-nitro-toolkit/commit/86ba643d01c75395309c0d1f156c0dac40fdd021) Thanks [@gugell](https://github.com/gugell)! - Add `getFileToolkitErrorCode` and the `FileToolkitErrorCode` type to read the code of a toolkit error. Every spec and option type now has TSDoc. Remove the unused `ListenerSubscription` type.

### Patch Changes

- [#6](https://github.com/iauti/react-native-nitro-toolkit/pull/6) [`86ba643`](https://github.com/iauti/react-native-nitro-toolkit/commit/86ba643d01c75395309c0d1f156c0dac40fdd021) Thanks [@gugell](https://github.com/gugell)! - Fix two Android bugs: minified release builds did not start the module, and `create-new` writes and `importFile` with `collision: 'fail'` always failed.
