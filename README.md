# React Native Nitro Toolkit

[![CI](https://github.com/iauti/react-native-nitro-toolkit/actions/workflows/ci.yml/badge.svg)](https://github.com/iauti/react-native-nitro-toolkit/actions/workflows/ci.yml)
[![MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
![platforms](https://img.shields.io/badge/platforms-iOS%20%7C%20Android-lightgrey)

Native packages for working with files and media in React Native on **iOS and
Android**, built with [Nitro Modules](https://nitro.margelo.com/). Each package
installs on its own, so an app links only the native code that it uses.

## Packages

| Package | Use it to | npm |
| --- | --- | --- |
| [@nitro-toolkit/files](packages/files/README.md) | Read, write, stream, hash, copy and import local files, with explicit overwrite and failure policies | [![npm](https://img.shields.io/npm/v/@nitro-toolkit/files.svg)](https://www.npmjs.com/package/@nitro-toolkit/files) |
| [@nitro-toolkit/media-meta](packages/media-meta/README.md) | Read the metadata of photos, videos and audio: size, duration, codecs, rotation, capture date and location | [![npm](https://img.shields.io/npm/v/@nitro-toolkit/media-meta.svg)](https://www.npmjs.com/package/@nitro-toolkit/media-meta) |
| [@nitro-toolkit/compress](packages/compress/README.md) | Create and extract ZIP archives | [![npm](https://img.shields.io/npm/v/@nitro-toolkit/compress.svg)](https://www.npmjs.com/package/@nitro-toolkit/compress) |
| [@nitro-toolkit/share](packages/share/README.md) | Share files with the system share sheet, and open them in another app | [![npm](https://img.shields.io/npm/v/@nitro-toolkit/share.svg)](https://www.npmjs.com/package/@nitro-toolkit/share) |
| [@nitro-toolkit/media-saver](packages/media-saver/README.md) | Save files to Photos and MediaStore | [![npm](https://img.shields.io/npm/v/@nitro-toolkit/media-saver.svg)](https://www.npmjs.com/package/@nitro-toolkit/media-saver) |
| [@nitro-toolkit/video](packages/video/README.md) | Compress videos to H.264 MP4 with the hardware encoder, with progress and cancel | [![npm](https://img.shields.io/npm/v/@nitro-toolkit/video.svg)](https://www.npmjs.com/package/@nitro-toolkit/video) |
| [@nitro-toolkit/cookies](packages/cookies/README.md) | Read and clear the HTTP cookies of the app | [![npm](https://img.shields.io/npm/v/@nitro-toolkit/cookies.svg)](https://www.npmjs.com/package/@nitro-toolkit/cookies) |

### Files

```ts
import { FileToolkit } from '@nitro-toolkit/files'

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

[Install and first steps](packages/files/README.md#install) ·
[Recipes](docs/RECIPES.md) ·
[API](docs/API.md) ·
[Alternatives](docs/ALTERNATIVES.md) ·
[All guides](docs/README.md)

### Media metadata

```ts
import { MediaMeta } from '@nitro-toolkit/media-meta'

const info = await MediaMeta.inspect('file:///path/to/clip.mov')
info.durationMs // 12480
info.video // { width: 1920, height: 1080, rotationDegrees: 90, codec: 'hevc', … }
```

It reads the file header and does not decode the media.

[Quick start](packages/media-meta/README.md) ·
[Recipes](packages/media-meta/docs/RECIPES.md) ·
[API](packages/media-meta/docs/API.md) ·
[Performance](packages/media-meta/docs/PERFORMANCE.md) ·
[All guides](packages/media-meta/docs/README.md)

### Video compression

```ts
import { Video } from '@nitro-toolkit/video'

const compression = Video.createCompression({ sourceUri: clip, maxSize: 1920, bitRate: 6_000_000 })
compression.addOnProgressListener((progress) => console.log(progress))
const { uri, byteCount } = await compression.start()
```

[README](packages/video/README.md)

### ZIP, sharing, Photos and cookies

```ts
import { Cookies } from '@nitro-toolkit/cookies'
import { MediaSaver } from '@nitro-toolkit/media-saver'
import { FileSharing } from '@nitro-toolkit/share'
import { ZipArchive } from '@nitro-toolkit/compress'

await ZipArchive.create({ source: folder, destination: archive, collision: 'fail' })
await FileSharing.shareFiles({ uris: [archive] })
await MediaSaver.saveFile({ uri: video, collection: 'videos' })
await Cookies.clearAllCookies()
```

## Design principles

- **Native work, typed results.** Each call runs in Swift, Kotlin or shared C++
  through [Nitro Modules](https://nitro.margelo.com/) (JSI). Results are typed
  objects, not strings to parse.
- **No hidden defaults for risky choices.** Overwrite, atomicity and collision
  behavior are explicit options, so a call does what it says.
- **Errors you can branch on.** Every package rejects with a coded message, for
  example `[file-toolkit/invalid-operation]`, and exports a helper that returns the
  code as a typed union.
- **Platform differences are documented, not hidden.** Each package README has a
  table of what differs between iOS and Android.
- **Small, independent packages.** Install only what you use. A package that
  needs a permission (Photos) or a provider (sharing) does not add it to apps
  that do not install it.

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

Up to 0.1.0, the file package was published as `react-native-nitro-filetoolkit`.
From 0.2.0, it is `@nitro-toolkit/files`, with the same API. See
[Migration](docs/MIGRATION.md#existing-toolkit-consumers).

## License

MIT © IAUTI Labs
