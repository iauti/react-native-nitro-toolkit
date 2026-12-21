# @nitro-toolkit/compress

Create and extract ZIP archives in React Native, with one C++ implementation for
iOS and Android.

[![npm](https://img.shields.io/npm/v/@nitro-toolkit/compress.svg)](https://www.npmjs.com/package/@nitro-toolkit/compress)
[![CI](https://github.com/iauti/react-native-nitro-toolkit/actions/workflows/ci.yml/badge.svg)](https://github.com/iauti/react-native-nitro-toolkit/actions/workflows/ci.yml)
[![MIT](https://img.shields.io/badge/license-MIT-blue.svg)](https://github.com/iauti/react-native-nitro-toolkit/blob/HEAD/LICENSE)
![platforms](https://img.shields.io/badge/platforms-iOS%20%7C%20Android-lightgrey)

## Features

- Compress a file or a directory, and extract an archive into a directory.
- The same C++ code and the system zlib on both platforms. The work runs off the
  JavaScript thread.
- Safe extraction: a size limit against ZIP bombs, CRC-32 checks, and no entry
  can leave the destination (`../`, absolute paths).
- Atomic output: a failed call does not leave a partial archive, and a damaged
  archive does not change the destination.
- ZIP64 for files above 4 GiB and more than 65,535 entries.
- Typed error codes (`[zip/…]`) and explicit `fail` / `replace` collision policies.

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
npm install @nitro-toolkit/compress react-native-nitro-modules@0.37.1
cd ios && pod install
```

The package contains native code. Rebuild the app after you install it; a Metro
reload is not enough. In Expo, use `npx expo install` and a development build
(`npx expo run:ios` / `npx expo run:android`). No permissions or configuration
are necessary.

## Quick start

```ts
import { getZipErrorCode, ZipArchive } from '@nitro-toolkit/compress'

const zip = await ZipArchive.create({
  source: 'file:///…/Documents/reports',
  destination: 'file:///…/Caches/reports.zip',
  collision: 'replace',
})
zip.entryCount // 12n
zip.byteCount // 48213n (size of the archive)

try {
  const { uris } = await ZipArchive.extract({
    source: zip.uri,
    destination: 'file:///…/Documents/restored',
    collision: 'fail',
    maxByteCount: 500_000_000n, // 500 MB of extracted content
  })
} catch (error) {
  if (getZipErrorCode(error) !== 'already-exists') throw error
}
```

Paths are `file://` URIs or absolute paths. Copy a `content://` file into app
storage first, for example with `importFile()` of
[@nitro-toolkit/files](https://github.com/iauti/react-native-nitro-toolkit/tree/HEAD/packages/files#readme).

## API reference

### `ZipArchive.create(options)`

```ts
create(options: CreateZipOptions): Promise<CreatedZip>
```

Compresses a file, or the contents of a directory, into a new archive.

| Option | Type | Description |
| --- | --- | --- |
| `source` | `string` | File or directory to compress. A directory is archived without its own name: `reports/a.pdf` becomes `a.pdf`. A file becomes one entry with its name. |
| `destination` | `string` | Archive to write. Missing parent directories are created. It can be inside `source`; the archive does not contain itself. |
| `collision` | `'fail' \| 'replace'` | `fail` rejects when `destination` exists. `replace` replaces it. |

Returns `CreatedZip`: `uri` (`file://` URI of the archive), `byteCount` (size of
the archive in bytes, `bigint`), and `entryCount` (files and directories, `bigint`).

- Hidden files and empty directories are included. Symbolic links are skipped.
- Entries keep the modification time and the Unix permissions of the files.
- The archive is written to a temporary file next to `destination` and then moved
  into place.

Errors: `invalid-uri`, `not-found`, `already-exists`, `unsupported` (an entry name
above 65,535 bytes), `io`.

### `ZipArchive.extract(options)`

```ts
extract(options: ExtractZipOptions): Promise<ExtractedFiles>
```

Extracts all files of an archive into a directory.

| Option | Type | Description |
| --- | --- | --- |
| `source` | `string` | Archive to read. |
| `destination` | `string` | Directory for the content. It and its missing parents are created. |
| `collision` | `'fail' \| 'replace'` | With an existing directory, `fail` rejects when one of the files exists, and `replace` replaces those files. Other files stay. |
| `maxByteCount` | `bigint` | Maximum total size of the extracted files, in bytes. Required. |

Returns `ExtractedFiles`: `uris` (`file://` URIs of the extracted files in archive
order, without directories) and `byteCount` (total size of the files in bytes).

- The call checks `maxByteCount` against the sizes in the archive before it writes
  anything, and stops a file that is larger than its header says.
- Each file is compared with its CRC-32 checksum. The content goes to a temporary
  directory next to `destination` first, so a damaged archive does not change
  `destination`.
- A missing `destination` is created in one move. With an existing directory, the
  files move one at a time, so a full disk or a crash in this last step can leave
  some of them in place.
- File names in UTF-8 and in the old DOS encoding (code page 437) are read.
  Backslashes in names become `/`.
- File dates and permissions are not restored.

Errors: `invalid-uri`, `not-found`, `already-exists`, `invalid-archive`,
`unsupported`, `limit-exceeded`, `io`.

### `getZipErrorCode(error)`

```ts
getZipErrorCode(error: unknown): ZipErrorCode | undefined
```

Returns the code of an error from this package, or `undefined` for any other value.

### Types

`ZipArchiver` (type of `ZipArchive`), `CreateZipOptions`, `CreatedZip`,
`ExtractZipOptions`, `ExtractedFiles`, `CollisionPolicy` (`'fail' | 'replace'`),
`ZipErrorCode`. Sizes and counts are `bigint` (`UInt64` in Nitro).

### Not supported

Passwords and encryption, symbolic links, multi-part archives, compression methods
other than store and deflate, compression levels, progress, and cancellation.

## Platform differences

None. Both platforms run the same C++ code.

## Errors

The promise rejects with a coded message, for example
`[zip/already-exists] /…/reports.zip`. Read the code with `getZipErrorCode(error)`.

| Code | When |
| --- | --- |
| `invalid-uri` | a path is not a `file://` URI or an absolute path, or has a malformed `%` escape |
| `not-found` | the source file, directory, or archive does not exist |
| `already-exists` | `collision` is `fail` and the archive, or a file of the extraction, exists; or the extraction target is a file, or a file of the archive is a directory in `destination` |
| `invalid-archive` | the file is not a ZIP archive, is damaged, fails a checksum, has two entries with the same name, or has an unsafe entry name |
| `unsupported` | the archive is encrypted, has more than one part, has symbolic links, or uses another compression method; or a name is too long to write |
| `limit-exceeded` | the extracted content is larger than `maxByteCount`, or the archive's directory is larger than 256 MiB |
| `io` | a read or write failed, for example because the disk is full or the app has no access |

## Troubleshooting

- **`invalid-uri` with a picker result:** `content://` URIs are not files. Copy the
  file into app storage first.
- **A `.nitro-zip-….tmp` item next to the destination:** this is the temporary
  output of a running call. The call removes it when it ends. An item that stays
  is from a call that the system stopped; you can delete it.
- **`limit-exceeded` for a small archive:** `maxByteCount` limits the extracted
  size, not the archive size. The extracted content can be much larger than the
  archive.

## Related packages

- [@nitro-toolkit/files](https://github.com/iauti/react-native-nitro-toolkit/tree/HEAD/packages/files#readme): read, write, and manage local files.
- [@nitro-toolkit/media-meta](https://github.com/iauti/react-native-nitro-toolkit/tree/HEAD/packages/media-meta#readme): read duration, size, codecs, and capture data of media files.
- [@nitro-toolkit/share](https://github.com/iauti/react-native-nitro-toolkit/tree/HEAD/packages/share#readme): share files with the share sheet, and open them in other apps.
- [@nitro-toolkit/media-saver](https://github.com/iauti/react-native-nitro-toolkit/tree/HEAD/packages/media-saver#readme): save files to Photos and MediaStore.
- [@nitro-toolkit/cookies](https://github.com/iauti/react-native-nitro-toolkit/tree/HEAD/packages/cookies#readme): read and clear the HTTP cookies of `fetch`.

## License

MIT © IAUTI Labs
