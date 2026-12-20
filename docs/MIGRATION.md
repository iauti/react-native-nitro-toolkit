# Migration guide

[Documentation](README.md) · [API](API.md) · [Alternatives](ALTERNATIVES.md)

This toolkit is not API-compatible with `rn-file-toolkit`, RNFS-style APIs,
Expo FileSystem, or react-native-file-access. Install it alongside your current
library and migrate one workflow at a time. Keep integrations for capabilities
that the toolkit does not yet implement.

## Translate operations, then review behavior

| Existing pattern | Toolkit equivalent | Review before switching |
| --- | --- | --- |
| Concatenate an app root and filename | `location(directory, relativePath)` | Use a portable relative path; see the platform root mappings |
| Keep a local absolute URI | `fromUri(uri)` | Requires an absolute `file://` URI, not a raw path or HTTP URL |
| Read a picked URI directly | `sourceFromUri()` → `importFile()` | External access is read-only and permission may expire |
| `exists(path)` | `await stat(location) !== undefined` | This is only a point-in-time check, not a lock |
| `readFile(path, 'utf8')` | `readText({ source, encoding: 'utf-8', maxByteCount })` | Required byte cap; rejects invalid text |
| `writeFile` / `appendFile` | `writeText(...)` | Explicit mode, encoding, atomicity, and parent-creation policy |
| `readDir` / `ls` | `list(...)` | Pages, optional cursor, hidden entries excluded |
| `mkdir` | `createDirectory(...)` | Explicit parent-creation policy |
| `copyFile` / `moveFile` | `copy(...)` / `move(...)` | Explicit collision/atomicity; returns destination metadata |
| `unlink` / `delete` | `remove(...)` | Explicit recursive and missing-entry policies |
| Base64 binary I/O | `readText` / `writeText` with `encoding: 'base64'` | For small files. Use `openReader()` / `openWriter()` with `ArrayBuffer` chunks for large ones |
| ZIP, sharing, cookies, or saving to Photos | The other packages of this repository | See the list below |
| Downloads and uploads | Keep a separate integration | These APIs are not available here |

Do not automatically prepend `file://` to arbitrary input. Let a picker supply
a valid URI or construct app-owned locations with `location()`.

## What `rn-file-toolkit` has that this toolkit does not

Compared with [rn-file-toolkit](https://github.com/chavan-labs/rn-file-toolkit)
1.0.15 on **2026-12-18**. "Missing" means that you must keep another library for it.

| `rn-file-toolkit` | Here |
| --- | --- |
| `fs.exists`, `stat`, `readFile`, `writeFile`, `appendFile`, `copyFile`, `moveFile`, `deleteFile`, `mkdir`, `ls`, `df`, `hash` (text files) | Available; see the table above. `df` is `getDiskSpace()` |
| `getCachedFiles`, `clearCache` | `list()` on `root('cache')`, and `clearManagedDirectory()` |
| `session` (a list of files to delete together, in memory) | Put the files in one folder and `remove()` it with `recursive: true` |
| `base64` in `readFile`, `writeFile`, `appendFile`; `saveBase64AsFile` | `encoding: 'base64'` in `readText()` and `writeText()` |
| `download`: progress, pause, resume, cancel, retry, checksum, background, Android notification | Missing |
| `getBackgroundDownloads`, `onDownloadComplete`, `onDownloadError`, `onDownloadRetry` | Missing |
| `setQueueOptions`, `getQueueStatus` (download queue with priorities) | Missing |
| `upload` (multipart) and `onUploadProgress` | Missing |
| `useDownload` hook | Missing |
| `urlToBase64` | `fetchBase64(url)` |
| `zip`, `unzip` | `create()` and `extract()` of [@nitro-toolkit/compress](../packages/compress/README.md) |
| `shareFile`, `openFile` | `shareFiles()` and `openFile()` of [@nitro-toolkit/share](../packages/share/README.md) |
| `saveToMediaStore` (Photos and MediaStore) | `saveFile()` of [@nitro-toolkit/media-saver](../packages/media-saver/README.md) |
| `getCookies`, `clearCookies` | `getCookies()` and `clearCookies()` of [@nitro-toolkit/cookies](../packages/cookies/README.md) |

This toolkit adds streaming reads and writes, atomic writes, collision policies,
paged listing, UTF-16 text, SHA-512, import of picker sources, and, in
[@nitro-toolkit/media-meta](../packages/media-meta/README.md),
media metadata.

## Existing toolkit consumers

- The package moved from `react-native-nitro-filetoolkit` to `@nitro-toolkit/files`.
  Replace the dependency and the imports. The API stays the same.
- `FileLocation` includes `origin: 'managed' | 'uri'`. Replace hand-authored
  objects with `location()`, `root()`, or `fromUri()`.
- Android `documents` maps directly to `Context.filesDir`. Review where older
  versions stored files before migrating user data; do not delete old storage
  until the migration has been verified.
- Picker/share URIs use `FileSource`; import them before local operations.
- Android provider grants are not persisted or renewed by the toolkit.
- Byte counts/offsets use `bigint`, not `number`. Convert to strings at JSON
  boundaries and check optional metadata before use.

Test migration on both platforms with existing files, missing files, collisions,
invalid text, and an unavailable picker source. Check that cleanup removes only
the data your app intended to remove.
