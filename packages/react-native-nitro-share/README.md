# react-native-nitro-share

Share files with the system share sheet, and open them, in React Native. Built on
[Nitro Modules](https://nitro.margelo.com), part of the
[React Native Nitro Toolkit](https://github.com/iauti/react-native-nitro-toolkit).

```bash
npm install react-native-nitro-share react-native-nitro-modules@0.37.1
```

Native code is included, so rebuild the app after installing. Expo apps need a
development build.

```ts
import { FileSharing, getShareErrorCode } from 'react-native-nitro-share'

const outcome = await FileSharing.shareFiles({
  uris: ['file:///…/report.pdf'],
  subject: 'Report',
})

await FileSharing.openFile({ uri: 'file:///…/report.pdf' }).catch((error) => {
  if (getShareErrorCode(error) !== 'no-app') throw error
  // Android: no installed app opens this type
})
```

| | iOS | Android |
| --- | --- | --- |
| `shareFiles` resolves | when the sheet closes: `completed` or `dismissed` | when the sheet opens: `unknown` |
| `openFile` shows | a preview in the app; types without a preview get the list of apps | another app, or the list of apps |
| `content://` URIs | – | ✓ |
| `title` | ignored | title of the sheet |

`mimeType` in `openFile` overrides the type that the file extension gives.

**Android:** the package adds its own `FileProvider`
(`${applicationId}.nitroshare.fileprovider`). It covers the files, cache and external
storage of the app and is not exported: the other app can read only the files of that
one call. Files must stay on disk until the other app has read them.

## Errors

The promise rejects with a coded message, for example `[share/invalid-uri] …`.
Read the code with `getShareErrorCode(error)`:

| Code | When |
| --- | --- |
| `invalid-uri` | `uris` is empty, or a URI has another scheme or is outside the app storage |
| `not-found` | a file does not exist |
| `no-app` | no app can open the file |
| `unavailable` | the app has no visible window |

## License

MIT © IAUTI Labs
