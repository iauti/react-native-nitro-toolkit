# Real-world corpus tests

These tests run all six packages against real files on a real phone. The flow has five steps:

1. Build a corpus of files on the Mac.
2. Push the corpus to the example app.
3. Run the harness tests on the phone.
4. Pull the phone's output back to the Mac.
5. Verify that output with tools that are not the packages under test.

The expected values come from `ffprobe`, `exiftool`, python `zipfile`, `unzip` and node `crypto`. They never come from the packages.

| Step | File |
| --- | --- |
| Build | `build.mjs` → `apps/example/.corpus/files/**` and `.corpus/manifest.json` (gitignored) |
| Push | `push.mjs` → `Documents/corpus/` in the app |
| Run | `src/real-world/*.harness.ts` and `src/share.manual.harness.ts` → `Documents/corpus-out/` |
| Pull and verify | `pull-and-verify.mjs` → `.corpus/report-<platform>.md` |
| Self-check | `bun scripts/corpus/self-check.mjs`: the phone's JS sha-256 and pattern code match the Mac's |

All commands below run from `apps/example`.

## 1. Build

```sh
brew install ffmpeg exiftool sevenzip jpeg-turbo webp   # python3, zip, ditto and sips ship with macOS
node scripts/corpus/build.mjs                            # ~225 MB, 2,101 files, about a minute the first time
```

- `--server-url http://<Mac LAN IP>:8099`: the cookie server as the phone sees it. The default is `http://localhost:8099`, which works on Android through `adb reverse`. An iPhone needs the Mac's LAN IP.
- `--cookie-domain-base <host>`: the base name for the Domain cookie cases. The default is `<server IP>.nip.io` (`127.0.0.1.nip.io` for localhost), which needs DNS on the phone.
- `--large`: adds a 4.2 GB pattern file, generated on the phone. The phone writes it, hashes it, zips it and unzips it. The Mac checks the zip. It needs about 14 GB free on the phone and the time to pull a 4.2 GB zip.
- `--manual-share`: enables `share.manual.harness.ts`. That test opens the share sheet and waits for a person to close it.
- `--force`: generates every file again. Without it, the existing files are kept and only the manifest is rebuilt. Rebuilding the manifest takes seconds, so you can rebuild with a different `--server-url` before each phone.

The summary in `manifest.json` lists anything the build could not make (`notGenerated`), together with the reason.

## 2. Push

```sh
node scripts/corpus/push.mjs --platform android --device <adb serial>      # adb devices
node scripts/corpus/push.mjs --platform ios --device <udid or name>        # xcrun devicectl list devices
```

- Both commands also empty `Documents/corpus-out`. Pass `--bundle-id <id>` if the app does not use `com.margelo.nitrofiletoolkit.example`.
- Android copies the corpus into the app's files directory with `run-as`, which needs a debuggable build (the debug variant).
- iOS uses `devicectl device copy to`, and the app must already be installed. If devicectl puts the folder one level too deep, the script detects it and copies the corpus again.

## 3. Run on the phone

Start the cookie server in a second terminal:

```sh
node scripts/test-server.mjs
```

The server listens on all interfaces. Android also needs a port forward: `adb -s <serial> reverse tcp:8099 tcp:8099`.

The real-world tests take minutes, not seconds, so set `HARNESS_TEST_TIMEOUT_MS`: 30 minutes is safe, and use 2 hours with `--large`.

**Android (physical).** `HARNESS_ANDROID_DEVICE` is `<ro.product.manufacturer>/<ro.product.model>`. Read both values with `adb -s <serial> shell getprop ro.product.manufacturer` and `… ro.product.model`.

Run one test file per command. Between test files the harness stops the app and starts it again. On a vivo phone, a run of the full folder failed after such restarts with "The app bridge was replaced by a newer app connection": a second app connection came while a test file ran. Each file alone passes. With one file per command, the harness does not restart the app during a run.

```sh
adb -s <serial> reverse tcp:8081 tcp:8081
for suite in compress cookies files media-meta media-saver; do
  HARNESS_ANDROID_DEVICE="vivo/V2419" HARNESS_TEST_TIMEOUT_MS=1800000 \
    bun run harness -- --harnessRunner android-device src/real-world/$suite.harness.ts
done
```

**iPhone (physical).** `HARNESS_IOS_DEVICE` is the phone's name as `xcrun devicectl list devices` shows it.

- Install a debug build first, for example with `bunx expo run:ios --device`.
- Metro must use port 8081.
- Before the run, give the app full Photos access in Settings, so that media-saver does not wait at a prompt.
- Allow Local Network access when iOS asks for it, so that the app can reach the cookie server.

```sh
HARNESS_IOS_DEVICE="iPhone SE" HARNESS_TEST_TIMEOUT_MS=1800000 \
  bun run harness -- --harnessRunner ios-device src/real-world
```

To run one package, give its file, for example `src/real-world/compress.harness.ts`. To run the manual share test, build with `--manual-share`, then run `src/share.manual.harness.ts` and share to any target, or close the sheet.

Each test file merges its results into `Documents/corpus-out/corpus-report.json`. If the corpus is missing, every test skips and says why.

## 4–5. Pull and verify

```sh
node scripts/corpus/pull-and-verify.mjs --platform android --device <adb serial>
node scripts/corpus/pull-and-verify.mjs --platform ios --device <udid or name>
node scripts/corpus/pull-and-verify.mjs --platform ios --from <a local corpus-out>   # no phone
```

The script pulls the folder into `.corpus/pulled-<platform>/`. Then it runs these checks:

- Every ZIP the phone created gets `unzip -t` and python `zipfile`. The checks cover the entry count, names (with the UTF-8 flag), sizes, CRCs and the sha-256 of each entry. For `--large`, this includes the sha-256 of the 4.2 GB entry.
- Every tree the phone extracted is compared with the archive. The comparison includes hidden files such as `__MACOSX/._*`, which the phone's `list()` skips. The Android pull unpacks the tar stream with python, because the macOS `tar` changes AppleDouble `._` files into metadata and does not write them. `devicectl` does not copy `._` files from an iPhone, so for iOS the report shows the phone's own check of these files (the phone reads the size and sha-256 of each expected file).
- `generated/gen-16m.bin`, which the phone wrote with a `FileWriter`, is hashed.
- No `.nitro-zip-*.tmp` or `.nitro-filetoolkit-*.tmp` staging leftovers may remain anywhere.

The report has these parts:

- The device, OS and build type, and how long the pull and verification took.
- A pass / fail / observe / skipped summary for each package.
- The failures, with expected and actual values.
- The timings measured on the phone.
- Every check.

The exit code is 1 if any check fails.

`observe` marks a value that a platform may legally report differently, or a value that the API does not promise. Examples are the iOS reading of MKV and WebM files, and cookie attributes on Android. These values are recorded but are not judged.
