# @nitro-toolkit/files

## 0.2.0

### Minor Changes

- [#8](https://github.com/iauti/react-native-nitro-toolkit/pull/8) [`f8ead99`](https://github.com/iauti/react-native-nitro-toolkit/commit/f8ead996ef74483c14ec213fa7a0ee9a207b5487) Thanks [@gugell](https://github.com/gugell)! - The package moved from `react-native-nitro-filetoolkit` to `@nitro-toolkit/files`. Replace the dependency and the imports.

- [#6](https://github.com/iauti/react-native-nitro-toolkit/pull/6) [`86ba643`](https://github.com/iauti/react-native-nitro-toolkit/commit/86ba643d01c75395309c0d1f156c0dac40fdd021) Thanks [@gugell](https://github.com/gugell)! - Add the `base64` encoding to `readText` and `writeText`, and add `fetchBase64(url)`.

- [#6](https://github.com/iauti/react-native-nitro-toolkit/pull/6) [`86ba643`](https://github.com/iauti/react-native-nitro-toolkit/commit/86ba643d01c75395309c0d1f156c0dac40fdd021) Thanks [@gugell](https://github.com/gugell)! - Add `getFileToolkitErrorCode` and the `FileToolkitErrorCode` type to read the code of a toolkit error. Every spec and option type now has TSDoc. Remove the unused `ListenerSubscription` type.

### Patch Changes

- [#6](https://github.com/iauti/react-native-nitro-toolkit/pull/6) [`86ba643`](https://github.com/iauti/react-native-nitro-toolkit/commit/86ba643d01c75395309c0d1f156c0dac40fdd021) Thanks [@gugell](https://github.com/gugell)! - Fix two Android bugs: minified release builds did not start the module, and `create-new` writes and `importFile` with `collision: 'fail'` always failed.
