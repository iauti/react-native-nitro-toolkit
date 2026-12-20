# @nitro-toolkit/files

Native filesystem APIs for React Native: typed locations, bounded reads,
staged writes, and explicit overwrite and failure policies. Built on
[Nitro Modules](https://nitro.margelo.com/).

[![npm](https://img.shields.io/npm/v/@nitro-toolkit/files.svg)](https://www.npmjs.com/package/@nitro-toolkit/files)
[![CI](https://github.com/iauti/react-native-nitro-toolkit/actions/workflows/ci.yml/badge.svg)](https://github.com/iauti/react-native-nitro-toolkit/actions/workflows/ci.yml)
[![MIT](https://img.shields.io/badge/license-MIT-blue.svg)](https://github.com/iauti/react-native-nitro-toolkit/blob/main/LICENSE)
[![Platforms](https://img.shields.io/badge/platforms-iOS%20%7C%20Android-lightgrey)](#platform-differences)

## Features

- **Typed locations.** Paths below app-owned roots (`documents`, `cache`, …)
  are validated and cannot leave their root, also through symbolic links.
- **Text and base64 I/O** with a byte limit on every read.
- **Chunked binary streaming** with `ArrayBuffer` readers and staged writers
  that change the destination only at `commit()`.
- **Explicit policies.** Every write, copy, move and import states what happens
  when the destination exists and whether the install must be atomic. There
  are no hidden defaults.
- **Picker and share imports** from `file://` (iOS, Android) and `content://`
  (Android) sources, with bounded memory.
- **Metadata, paged listing, hashing (MD5, SHA-1, SHA-256, SHA-512), disk
  space, and cache clearing.**

Byte counts, offsets and entry counts are `bigint`: write `1024n`, not `1024`.

Not included: network downloads and uploads, React hooks, a file picker, and
web support. This IAUTI Labs package is a successor to `rn-file-toolkit` with a
new API; it is not a drop-in replacement.

## Requirements

| Requirement | Version |
| --- | --- |
| React Native | New Architecture. The example app uses 0.86.3. |
| `react-native-nitro-modules` | `>=0.37.1 <0.38.0` |
| iOS | React Native default (`min_ios_version_supported`). visionOS 1.0 is declared in the podspec. |
| Android | React Native default `minSdkVersion` (library fallback: 23) |
| Expo | Development build (`npx expo run:ios` / `run:android`). Expo Go is not supported. The example app uses Expo 57. |

<a id="install"></a>

## Installation

```bash
npm install @nitro-toolkit/files react-native-nitro-modules@0.37.1
cd ios && pod install && cd ..
```

With Expo:

```bash
npx expo install @nitro-toolkit/files react-native-nitro-modules@0.37.1
npx expo run:ios   # or: npx expo run:android
```

The package contains native code. Rebuild the app after you install or update
it: a Metro reload does not load new native code.

### Permissions and configuration

None. All managed roots are inside app-owned storage, so the package needs no
Info.plist keys, no Android manifest entries, and no storage permission.

For picker results: on iOS, configure the picker to return a file copy (for
example `copyToCacheDirectory: true` in Expo Document Picker). On Android,
import a `content://` URI while the app still has the provider's grant. The
package does not keep or renew grants.

## Quick start

```ts
import { FileToolkit } from '@nitro-toolkit/files'

export async function saveAndReadNote(): Promise<string> {
  const files = FileToolkit.getFileSystem()
  const note = files.location('documents', 'notes/hello.txt')

  await files.writeText({
    destination: note,
    text: 'Hello from Nitro',
    encoding: 'utf-8',
    mode: 'replace',
    atomicity: 'required',
    createParentDirectories: true,
  })

  const text = await files.readText({
    source: note,
    encoding: 'utf-8',
    maxByteCount: 1_048_576n, // 1 MiB
  })
  return text // 'Hello from Nitro'
}
```

`location()` makes a reference; it does not create the file. The write creates
the file and its missing parent folders, and replaces it on the next run.
`atomicity: 'required'` rejects when an atomic install is not possible.

More: [Locations and policies](https://github.com/iauti/react-native-nitro-toolkit/blob/main/docs/CONCEPTS.md) ·
[Recipes](https://github.com/iauti/react-native-nitro-toolkit/blob/main/docs/RECIPES.md) (JSON, picker import, paging, streaming) ·
[Full API](https://github.com/iauti/react-native-nitro-toolkit/blob/main/docs/API.md) ·
[Migration](https://github.com/iauti/react-native-nitro-toolkit/blob/main/docs/MIGRATION.md) ·
[Alternatives](https://github.com/iauti/react-native-nitro-toolkit/blob/main/docs/ALTERNATIVES.md)

## API reference

Every symbol below is exported from `@nitro-toolkit/files`. All option fields
are required unless marked `?`. Synchronous methods validate input and throw.
Promise methods do the I/O on a native background queue and reject. Wrap both
in `try`/`catch` with `await`.

### `FileToolkit`

```ts
const FileToolkit: FileToolkitFactory
FileToolkit.getFileSystem(): FileSystem
```

The entry point. `getFileSystem()` returns the same `FileSystem` instance on
every call. Importing the package throws when the native code is not in the
app binary (Expo Go, Node, Jest, or no rebuild).

### Locations and sources

```ts
location(directory: ManagedDirectory, relativePath: string): FileLocation
root(directory: ManagedDirectory): FileLocation
fromUri(uri: string): FileLocation
sourceFromUri(uri: string): FileSource
```

| Method | Returns | Throws |
| --- | --- | --- |
| `location` | A reference below a managed root (`origin: 'managed'`). It does not create the entry. | `invalid-location`: empty path, leading `/`, `\`, NUL, an empty, `.` or `..` segment, or a path that leaves the root through a link. |
| `root` | The root folder (`origin: 'managed'`). It creates the folder when missing. | `invalid-location`: the root is a symbolic link. `invalid-operation`: the root cannot be created. |
| `fromUri` | A reference from an absolute, percent-encoded `file:///…` URI (`origin: 'uri'`). It does not grant access. | `invalid-location`: raw path, `content://`, HTTP, a host, an unencoded space or non-ASCII character, or `%2F`, `%5C`, `%00`. |
| `sourceFromUri` | A read-only `FileSource` for `inspectSource` and `importFile`. | `invalid-location`: unsupported scheme or malformed URI. iOS accepts `file://` only; Android also `content://`. |

`ManagedDirectory` values and their folders:

| Value | Use | iOS | Android |
| --- | --- | --- | --- |
| `'documents'` | Files the app keeps | `Documents` | `filesDir` |
| `'application-support'` | Internal app data | `Library/Application Support` | `filesDir/ApplicationSupport` |
| `'cache'` | Data the app can create again | `Library/Caches` | `cacheDir` |
| `'temporary'` | Short-lived work files | App temporary directory | `cacheDir/Temporary` |
| `'downloads'` | App-owned downloads (not the public Downloads folder) | `Documents/Downloads` | `filesDir/Downloads` |

Store the `ManagedDirectory` and the relative path, not `FileLocation.uri`: the
sandbox path can change between installs. Do not write a `FileLocation` or
`FileSource` as an object literal.

### Import an external file

```ts
inspectSource(source: FileSource): Promise<SourceInfo | undefined>
importFile(options: ImportFileOptions): Promise<FileInfo>
```

`inspectSource` resolves the display name and size when the provider gives
them, or `undefined` when the source does not exist. `SourceInfo` has
`source`, `name?: string` and `byteCount?: bigint`.

`importFile` copies the source through a staging file next to the destination,
with bounded memory. It creates missing parents. There is no size limit,
progress, or cancel.

| `ImportFileOptions` | Type | Meaning |
| --- | --- | --- |
| `source` | `FileSource` | From `sourceFromUri` |
| `destination` | `FileLocation` | Where to put the copy |
| `collision` | `CollisionPolicy` | `'fail'` claims the name exclusively; `'replace'` replaces |
| `atomicity` | `Atomicity` | Used with `collision: 'replace'` |

Errors: `invalid-operation` when the destination exists with `'fail'`, or an
atomic install is not possible with `'required'`. Android also uses
`invalid-operation` when the source is unavailable or access is denied; iOS
rejects a missing source with an OS error.

```ts
const imported = await files.importFile({
  source: files.sourceFromUri(pickedUri),
  destination: files.location('documents', 'imports/report.pdf'),
  collision: 'replace',
  atomicity: 'preferred',
})
```

### Metadata and listing

```ts
stat(location: FileLocation): Promise<FileInfo | undefined>
list(options: ListOptions): Promise<FilePage>
```

`stat` resolves `undefined` when the entry does not exist. It does not follow a
symbolic link.

| `FileInfo` | Type | Meaning |
| --- | --- | --- |
| `kind` | `'file' \| 'directory' \| 'symbolic-link'` | `FileKind` |
| `location` | `FileLocation` | Always `origin: 'uri'` |
| `name` | `string` | Last path component |
| `byteCount?` | `bigint` | File size in bytes; only for files |
| `symbolicLinkTarget?` | `FileLocation` | Only for symbolic links |
| `createdAt?` | `Date` | iOS only |
| `modifiedAt?` | `Date` | Android: whole seconds, API 26+ |

| `ListOptions` | Type | Meaning |
| --- | --- | --- |
| `directory` | `FileLocation` | An existing directory |
| `cursor?` | `string` | `nextCursor` of the previous page. Default: first page |
| `maxEntryCount` | `bigint` | Page size, more than `0n` |
| `recursive` | `boolean` | Include all subdirectories |

`FilePage` has `items: FileInfo[]` and `nextCursor?: string` (missing on the
last page). Hidden dot-files are left out. The cursor is an offset: a change
to the directory between pages can skip or repeat entries. Each page reads and
sorts the whole listing natively.

Errors: `invalid-operation` when the location is not a directory,
`maxEntryCount` is `0n`, or the cursor is invalid. `resource-limit` when
`maxEntryCount` is above the platform limit.

### Text and base64

```ts
readText(options: ReadTextOptions): Promise<string>
writeText(options: WriteTextOptions): Promise<FileInfo>
```

| `ReadTextOptions` | Type | Meaning |
| --- | --- | --- |
| `source` | `FileLocation` | The file to read |
| `encoding` | `TextEncoding` | `'utf-8'`, `'utf-16le'`, `'utf-16be'`, or `'base64'` |
| `maxByteCount` | `bigint` | Largest file size in bytes (not characters) |

| `WriteTextOptions` | Type | Meaning |
| --- | --- | --- |
| `destination` | `FileLocation` | The file to write |
| `text` | `string` | Text, or base64 / a `data:…;base64,` URI for `'base64'` |
| `encoding` | `TextEncoding` | How to encode `text` |
| `mode` | `WriteMode` | `'create-new'`, `'replace'`, or `'append'` (in place, never atomic) |
| `atomicity` | `Atomicity` | Used with `mode: 'replace'` |
| `createParentDirectories` | `boolean` | Create missing parents, or reject |

Errors: `resource-limit` when the file is larger than `maxByteCount`.
`invalid-operation` when the bytes or text are not valid for the encoding, the
destination exists with `'create-new'`, a parent is missing, or an atomic
install is not possible with `'required'`.

### Streaming reads: `FileReader`

```ts
openReader(location: FileLocation): Promise<FileReader>

interface FileReader {
  readonly location: FileLocation
  readonly position: bigint            // next read offset, starts at 0n
  read(maxByteCount: bigint): Promise<ReadChunk>
  seek(offset: bigint): Promise<void>
  close(): void                        // a second call does nothing
}
```

`ReadChunk` has `data: ArrayBuffer`, `offset: bigint` (file offset of the first
byte) and `isEndOfFile: boolean`. A chunk can be shorter than asked. The end of
file is the size when the reader was opened. `read(0n)` does not move the
position. Calls after `close()` reject with `invalid-operation`; a
`maxByteCount` above the platform limit fails with `resource-limit`.

```ts
const reader = await files.openReader(files.location('cache', 'input.bin'))
try {
  while (true) {
    const chunk = await reader.read(64n * 1024n) // 64 KiB
    process(chunk.data)
    if (chunk.isEndOfFile) break
  }
} finally {
  reader.close()
}
```

### Streaming writes: `FileWriter`

```ts
openWriter(options: OpenWriterOptions): Promise<FileWriter>

interface FileWriter {
  readonly destination: FileLocation
  readonly position: bigint            // starts at 0n, or the file size for 'append'
  write(data: ArrayBuffer): Promise<void>
  flush(): Promise<void>               // sync staging, destination unchanged
  commit(): Promise<FileInfo>          // install staging at the destination
  abort(): Promise<void>               // remove staging
  close(): void                        // before commit(), also removes staging
}
```

`OpenWriterOptions` has `destination`, `mode`, `atomicity` and
`createParentDirectories`, with the same meaning as in `writeText`. Bytes go
to a staging file next to the destination. With `'append'`, the writer first
copies the existing file into staging, so it needs free space for that copy.

After `commit()`, `abort()` or `close()`, the writer is finished and `write`,
`flush` and `commit` reject with `invalid-operation`. `commit()` also rejects
with `invalid-operation` when the destination exists with `'create-new'`, or an
atomic install is not possible with `'required'`. After a failed `commit()`,
call `abort()` to remove the staging file.

```ts
const writer = await files.openWriter({
  destination: files.location('documents', 'out.bin'),
  mode: 'replace',
  atomicity: 'required',
  createParentDirectories: true,
})
try {
  await writer.write(bytes)
  await writer.commit()
} catch (error) {
  await writer.abort()
  throw error
} finally {
  writer.close()
}
```

### Directories, copy, move, remove

```ts
createDirectory(options: CreateDirectoryOptions): Promise<FileInfo>
copy(options: CopyOptions): Promise<FileInfo>
move(options: MoveOptions): Promise<FileInfo>
remove(options: RemoveOptions): Promise<void>
```

| Options | Fields |
| --- | --- |
| `CreateDirectoryOptions` | `location`, `createParentDirectories: boolean` |
| `CopyOptions` | `source`, `destination`, `collision`, `atomicity`, `followSymbolicLinks: boolean` |
| `MoveOptions` | `source`, `destination`, `collision`, `atomicity` |
| `RemoveOptions` | `location`, `recursive: boolean`, `missing: MissingPolicy` |

- `copy` copies files, directories and links through a staging entry, and
  creates missing parents. `followSymbolicLinks: true` copies the target of a
  link source instead of the link.
- `move` renames when possible. With `atomicity: 'required'`, a move that
  cannot be a rename (for example to another volume) rejects. `'preferred'`
  and `'none'` fall back to copy and delete.
- `remove` removes a link, not its target. A directory that is not empty needs
  `recursive: true`. `missing: 'ignore'` resolves when the entry is missing.
- `copy` and `move` check the destination before they start. They do not lock
  it against a concurrent writer.

Errors: `invalid-operation` when the destination exists with
`collision: 'fail'`, an atomic install or rename is not possible with
`'required'`, the entry is missing with `missing: 'fail'`, or a directory is
not empty without `recursive`.

### Utilities

```ts
hash(options: HashOptions): Promise<string>
getDiskSpace(directory: ManagedDirectory): Promise<DiskSpace>
clearManagedDirectory(options: ClearManagedDirectoryOptions): Promise<ClearResult>
```

| Method | Input | Result |
| --- | --- | --- |
| `hash` | `source`, `algorithm: 'md5' \| 'sha-1' \| 'sha-256' \| 'sha-512'` | Lowercase hexadecimal digest |
| `getDiskSpace` | A managed root (it does not need to exist) | `availableByteCount: bigint`, `totalByteCount: bigint` of its volume. Not a per-folder quota |
| `clearManagedDirectory` | `directory`, `recursive: boolean` | `removedEntryCount: bigint`, `reclaimedByteCount: bigint` |

`clearManagedDirectory` removes the contents of a root and keeps the root.
Hidden entries are removed too. With `recursive: false`, subdirectories stay.
A missing root resolves with `0n` counts. It is not a transaction: a failure
can come after some entries are removed. On Android the roots overlap (see
[Platform differences](#platform-differences)), so prefer `remove` on a known
app subdirectory.

### `fetchBase64`

```ts
function fetchBase64(url: string, options?: FetchBase64Options): Promise<Base64Content>
```

| Parameter | Type | Meaning |
| --- | --- | --- |
| `url` | `string` | HTTP or HTTPS URL |
| `options.headers?` | `Record<string, string>` | Request headers. Default: none |

Resolves with `base64` (no prefix), `mimeType` (from `Content-Type`, default
`'application/octet-stream'`) and `dataUri`. It uses the global `fetch` and
keeps the whole body in memory, so use it for small files such as icons. It
does not write a file. Rejects with `[file-toolkit/http]` for a status that is
not 2xx; network errors have no toolkit code.

```ts
const icon = await fetchBase64('https://example.com/icon.png')
await files.writeText({
  destination: files.location('cache', 'icon.png'),
  text: icon.base64,
  encoding: 'base64',
  mode: 'replace',
  atomicity: 'preferred',
  createParentDirectories: true,
})
```

### Policy types

| Type | Values |
| --- | --- |
| `WriteMode` | `'create-new'`: reject an existing destination. `'replace'`: replace or create. `'append'`: add to the end or create. |
| `CollisionPolicy` | `'fail'`: reject an existing destination. `'replace'`: replace it. |
| `MissingPolicy` | `'fail'`: reject a missing entry. `'ignore'`: resolve. |
| `Atomicity` | `'required'`: atomic install or reject. `'preferred'`: atomic when possible; the fallback removes the old destination first, so a failure can leave none. `'none'`: no atomic guarantee. |

See [write policies](https://github.com/iauti/react-native-nitro-toolkit/blob/main/docs/CONCEPTS.md#write-policies).

### Exported types

`FileToolkitFactory`, `FileSystem`, `FileReader`, `FileWriter`, `FileLocation`,
`FileLocationOrigin`, `ManagedDirectory`, `FileSource`, `FileSourceScheme`,
`SourceInfo`, `FileInfo`, `FileKind`, `FilePage`, `ReadChunk`, `DiskSpace`,
`ClearResult`, `Base64Content`, `FileToolkitErrorCode`, every `*Options` type,
and the policy types above. Each type and field has TSDoc in your editor.

## Platform differences

| Area | iOS | Android |
| --- | --- | --- |
| `sourceFromUri` schemes | `file://` | `file://`, `content://` |
| `FileInfo.createdAt` | Present when the file system records it | Always missing |
| `FileInfo.modifiedAt` | Full precision | Whole seconds; missing below API 26 |
| `list` sort order | Finder-like order of the full path (`localizedStandardCompare`) | Case-insensitive order of the full path |
| `list` hidden entries | Dot-files and entries with the hidden flag are left out | Dot-files are left out |
| Largest `maxByteCount` / `maxEntryCount` | `2n ** 63n - 1n` | `2_147_483_647n` |
| `copy` with `followSymbolicLinks: true` | Follows the source link only | Also follows links inside a copied directory |
| Missing source in `copy` / `importFile` | OS error, no toolkit code | `invalid-operation` |
| `createDirectory` on an existing directory | Resolves with `createParentDirectories: true`, OS error otherwise | Resolves |
| `getDiskSpace().availableByteCount` | Capacity for important data, can include purgeable space | `File.getUsableSpace()` |
| Exclusive install (`'create-new'`, `collision: 'fail'`) | Hard link, the name appears only when complete | Claims the name with an empty file, then renames over it |
| Overlapping roots | No | `documents` contains `downloads` and `application-support`; `cache` contains `temporary` |
| `FileWriter.close()` after a failed `commit()` | Leaves the staging file; call `abort()` | Removes the staging file |

## Errors

Toolkit errors carry a code in brackets in the message, for example
`[file-toolkit/invalid-location] URI is malformed`. Read it with
`getFileToolkitErrorCode`:

```ts
function getFileToolkitErrorCode(error: unknown): FileToolkitErrorCode | undefined
```

```ts
import { getFileToolkitErrorCode } from '@nitro-toolkit/files'

try {
  await files.readText({ source, encoding: 'utf-8', maxByteCount: 64n * 1024n })
} catch (error) {
  if (getFileToolkitErrorCode(error) === 'resource-limit') {
    // The file is larger than 64 KiB.
  } else {
    throw error
  }
}
```

| Code | When |
| --- | --- |
| `invalid-location` | An unsafe relative path, a malformed or unsupported URI, an unsupported source scheme, a managed root that is a symbolic link, or a path that leaves its managed root. |
| `invalid-operation` | The destination exists, a parent or entry is missing, a directory is not empty, a reader or writer is closed, an atomic install is not possible, text is not valid for the encoding, `maxEntryCount` is `0n`, or a list cursor is invalid. |
| `resource-limit` | A file is larger than `maxByteCount`, or a count or offset is above the platform limit. |
| `http` | `fetchBase64` got an HTTP status that is not 2xx. |

Errors from the OS or a content provider (for example a missing file in
`readText` or `hash`) have no code, so `getFileToolkitErrorCode` returns
`undefined`. Always handle that case.

## Troubleshooting

- **`HybridObject ... was not found` on import.** The native
  code is not in the app. Install `react-native-nitro-modules`, run
  `pod install`, rebuild the app, and enable the New Architecture. Expo Go,
  Node and Jest cannot load it; mock your own file adapter in unit tests.
- **TypeScript rejects `1024n`, or `JSON.stringify` fails.** Counts are
  `bigint`. Use an ES2020 or newer TypeScript target, and convert with
  `.toString()` before JSON.
- **A picker URI is rejected.** Do not pass `content://` to `fromUri`. Use
  `sourceFromUri` and `importFile`. On iOS, configure the picker to return a
  file copy.
- **A streaming write did not create the file.** `write()` changes only the
  staging file. Await `commit()`.
- **Files do not appear in the device's Downloads app.** `downloads` is private
  app storage. Use
  [@nitro-toolkit/media-saver](https://github.com/iauti/react-native-nitro-toolkit/tree/main/packages/media-saver#readme).

More in
[Troubleshooting](https://github.com/iauti/react-native-nitro-toolkit/blob/main/docs/TROUBLESHOOTING.md).

## Related packages

- [@nitro-toolkit/media-meta](https://github.com/iauti/react-native-nitro-toolkit/tree/main/packages/media-meta#readme): read photo, video and audio metadata without decoding.
- [@nitro-toolkit/compress](https://github.com/iauti/react-native-nitro-toolkit/tree/main/packages/compress#readme): create and extract ZIP archives.
- [@nitro-toolkit/share](https://github.com/iauti/react-native-nitro-toolkit/tree/main/packages/share#readme): share files with the system share sheet and open them in another app.
- [@nitro-toolkit/media-saver](https://github.com/iauti/react-native-nitro-toolkit/tree/main/packages/media-saver#readme): save files to Photos and MediaStore.
- [@nitro-toolkit/cookies](https://github.com/iauti/react-native-nitro-toolkit/tree/main/packages/cookies#readme): read and clear the HTTP cookies of the app.

## License

MIT © IAUTI Labs
