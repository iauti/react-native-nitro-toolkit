# react-native-nitro-zip

Create and extract ZIP archives in React Native. Both platforms use the same
C++ code and the zlib of the system. Built on
[Nitro Modules](https://nitro.margelo.com), part of the
[React Native Nitro Toolkit](https://github.com/iauti/react-native-nitro-toolkit).

```bash
npm install react-native-nitro-zip react-native-nitro-modules@0.37.1
```

Native code is included, so rebuild the app after installing. Expo apps need a
development build.

```ts
import { ZipArchive } from 'react-native-nitro-zip'

const zip = await ZipArchive.create({
  source: 'file:///…/documents/reports',
  destination: 'file:///…/cache/reports.zip',
  collision: 'replace',
})
zip.entryCount // 12n
zip.byteCount // 48213n

const { uris } = await ZipArchive.extract({
  source: zip.uri,
  destination: 'file:///…/documents/restored',
  collision: 'fail',
  maxByteCount: 500_000_000n,
})
```

Paths are `file://` URIs or absolute paths. Import a `content://` file first, for
example with `importFile()` of
[react-native-nitro-filetoolkit](https://www.npmjs.com/package/react-native-nitro-filetoolkit).

## Create

- A directory is archived without its own name: `reports/a.pdf` becomes `a.pdf`.
  A file becomes one entry with its name.
- Hidden files and empty directories are included. Symbolic links are skipped.
- Files above 4 GiB and more than 65,535 entries work (ZIP64).
- The archive is written next to `destination` and then moved into place.

## Extract

- `maxByteCount` is the limit for the extracted content, not for the archive. It
  stops ZIP bombs.
- Entries that leave the destination (`../`, absolute paths) reject the archive.
- Each file is compared with its checksum. The content is first written next to
  `destination`, so a damaged archive does not change `destination`.
- With an existing destination, `fail` rejects when one of the files exists, and
  `replace` replaces those files. Other files stay. Files move one at a time, so a
  full disk or a crash in this last step can leave some of them in place.
- File dates and permissions are not restored.

Not supported: passwords, encryption, symbolic links, multi-part archives,
compression methods other than store and deflate, progress and cancellation.

## Errors

The promise rejects with a coded message, for example `[zip/already-exists] …`.
Read the code with `getZipErrorCode(error)`:

| Code | When |
| --- | --- |
| `already-exists` | the destination, or a file in it, exists and `collision` is `fail` |
| `invalid-uri` | the URI is not a `file://` URI or an absolute path |
| `not-found` | the source does not exist |
| `invalid-archive` | the file is not a ZIP archive, is damaged, or has an unsafe entry name |
| `unsupported` | the archive uses a feature from the list above |
| `limit-exceeded` | the content is larger than `maxByteCount` |
| `io` | a read or write failed, for example because the disk is full |

## License

MIT © IAUTI Labs
