# React Native Nitro Toolkit

[![CI](https://github.com/iauti/react-native-nitro-toolkit/actions/workflows/ci.yml/badge.svg)](https://github.com/iauti/react-native-nitro-toolkit/actions/workflows/ci.yml)
[![MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

Native packages for working with files and media in React Native on **iOS and
Android**, built with [Nitro Modules](https://nitro.margelo.com/). Each package
installs on its own, so an app links only the native code that it uses.

## Packages

| Package | Use it to | npm |
| --- | --- | --- |
| [react-native-nitro-filetoolkit](packages/react-native-nitro-filetoolkit/README.md) | Read, write, stream, hash, copy and import local files, with explicit overwrite and failure policies | [![npm](https://img.shields.io/npm/v/react-native-nitro-filetoolkit.svg)](https://www.npmjs.com/package/react-native-nitro-filetoolkit) |
| [react-native-nitro-media-meta](packages/react-native-nitro-media-meta/README.md) | Read the metadata of photos, videos and audio: size, duration, codecs, rotation, capture date and location | [![npm](https://img.shields.io/npm/v/react-native-nitro-media-meta.svg)](https://www.npmjs.com/package/react-native-nitro-media-meta) |
| [react-native-nitro-zip](packages/react-native-nitro-zip/README.md) | Create and extract ZIP archives | [![npm](https://img.shields.io/npm/v/react-native-nitro-zip.svg)](https://www.npmjs.com/package/react-native-nitro-zip) |
| [react-native-nitro-share](packages/react-native-nitro-share/README.md) | Share files with the system share sheet, and open them in another app | [![npm](https://img.shields.io/npm/v/react-native-nitro-share.svg)](https://www.npmjs.com/package/react-native-nitro-share) |
| [react-native-nitro-media-saver](packages/react-native-nitro-media-saver/README.md) | Save files to Photos and MediaStore | [![npm](https://img.shields.io/npm/v/react-native-nitro-media-saver.svg)](https://www.npmjs.com/package/react-native-nitro-media-saver) |
| [react-native-nitro-cookie-store](packages/react-native-nitro-cookie-store/README.md) | Read and clear the HTTP cookies of the app | [![npm](https://img.shields.io/npm/v/react-native-nitro-cookie-store.svg)](https://www.npmjs.com/package/react-native-nitro-cookie-store) |

### Files

```ts
import { FileToolkit } from 'react-native-nitro-filetoolkit'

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
```

[Install and first steps](packages/react-native-nitro-filetoolkit/README.md#install) ·
[Recipes](docs/RECIPES.md) ·
[API](docs/API.md) ·
[Alternatives](docs/ALTERNATIVES.md) ·
[All guides](docs/README.md)

### Media metadata

```ts
import { MediaMeta } from 'react-native-nitro-media-meta'

const info = await MediaMeta.inspect('file:///path/to/clip.mov')
info.durationMs // 12480
info.video // { width: 1920, height: 1080, rotationDegrees: 90, codec: 'hevc', … }
```

It reads the file header and does not decode the media.

[Quick start](packages/react-native-nitro-media-meta/README.md) ·
[Recipes](packages/react-native-nitro-media-meta/docs/RECIPES.md) ·
[API](packages/react-native-nitro-media-meta/docs/API.md) ·
[Performance](packages/react-native-nitro-media-meta/docs/PERFORMANCE.md) ·
[All guides](packages/react-native-nitro-media-meta/docs/README.md)

### ZIP, sharing, Photos and cookies

```ts
import { Cookies } from 'react-native-nitro-cookie-store'
import { MediaSaver } from 'react-native-nitro-media-saver'
import { FileSharing } from 'react-native-nitro-share'
import { ZipArchive } from 'react-native-nitro-zip'

await ZipArchive.create({ source: folder, destination: archive, collision: 'fail' })
await FileSharing.shareFiles({ uris: [archive] })
await MediaSaver.saveFile({ uri: video, collection: 'videos' })
await Cookies.clearAllCookies()
```

## Requirements

- React Native with the New Architecture. Expo apps need a development build;
  Expo Go and web are not supported.
- `react-native-nitro-modules >=0.37.1 <0.38.0`.
- The repository is tested with React Native **0.86.3**, Expo **57.0.20** and
  Nitro Modules **0.37.1**. Other versions can work, but are not tested here.

Rebuild the native app after you install a package. A Metro reload cannot add
native code.

## Repository

| Path | Contents |
| --- | --- |
| `packages/` | The packages |
| `docs/` | Guides for the file toolkit, and the [release process](docs/RELEASING.md) |
| [`apps/example`](apps/example/README.md) | Expo app with a filesystem playground, native tests and benchmarks |

```bash
bun install --frozen-lockfile
bun run specs
bun run --cwd apps/example ios
# Or: bun run --cwd apps/example android
```

A change to a package ships with a changeset (`bun run changeset`). The packages
share one version and are published to npm with trusted publishing; see
[Releasing](docs/RELEASING.md).

Missing compared with `rn-file-toolkit`, the library that this project started
from: downloads and uploads. See the
[full list](docs/MIGRATION.md#what-rn-file-toolkit-has-that-this-toolkit-does-not).

Read [Contributing](CONTRIBUTING.md) before you open a pull request. Report
security problems as described in [Security](SECURITY.md), not in a public issue.

This repository was named `react-native-nitro-filetoolkit` before it held more
than one package. The npm package of that name did not change.

## License

MIT © IAUTI Labs
