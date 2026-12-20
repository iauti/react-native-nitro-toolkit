# OS metadata APIs for a Nitro `MediaMetadata` module (iOS + Android)

Date: 2026-12-16. Doc state: Apple docs incl. iOS 27.x betas/releases, Android API 37.1, AOSP `main`.

**Cost classes.** **A** = in-memory / DB row / `stat`, no file content read. **B** = reads the container header or index only (bytes << file size). **C** = decodes, reads the whole file, or downloads over the network.

**Evidence markers.** `[doc]` = official reference page (linked). `[aosp]` = AOSP source (linked). `[exp]` = measured on this Mac on 2026-12-16; method in §9. `unverified` = no primary source found.

---

## 0. Prior art: `react-native-media-meta` @ `a7f10e30` (2020-12-12)

Source: [RNMediaMeta.m](https://github.com/mybigday/react-native-media-meta/blob/a7f10e30a466fba5debf3c4f7bcfd6f18e44870d/ios/RNMediaMeta/RNMediaMeta.m), [RNMediaMeta.java](https://github.com/mybigday/react-native-media-meta/blob/a7f10e30a466fba5debf3c4f7bcfd6f18e44870d/android/src/main/java/com/mybigday/rnmediameta/RNMediaMeta.java), [index.js](https://github.com/mybigday/react-native-media-meta/blob/a7f10e30a466fba5debf3c4f7bcfd6f18e44870d/index.js). JS API: `get(path, {getThumb: true, ...options})`.

### iOS: how it gets the keys
`AVURLAsset(fileURLWithPath:)` with `AVURLAssetPreferPreciseDurationAndTimingKey: YES`. It loads `commonMetadata` with `loadValuesAsynchronouslyForKeys`, then filters by `AVMetadataKeySpaceCommon`.

| Returned key | Source | Note |
|---|---|---|
| `albumName`, `artist`, `copyrights`, `creationDate`, `language`, `location`, `lastModifiedDate`, `publisher`, `title` | `commonMetadata`, common key with the same raw string | Value is `item.value` as is (NSString/NSDate/NSData). `location` is the raw ISO 6709 string. |
| `comment`, `date`, `encodedby`, `genre`, `performer` | the same lookup | **Never filled.** These are not AVFoundation common keys. The common keys are `accessibilityDescription, albumName, artist, artwork, author, contributor, copyrights, creationDate, creator, description, format, identifier, language, lastModifiedDate, location, make, model, publisher, relation, software, source, subject, title, type` ([AVMetadataKey](https://developer.apple.com/documentation/avfoundation/avmetadatakey)). |
| `thumb` | Artwork (`AVMetadataCommonKeyArtwork`) → PNG → base64. Then it is **overwritten** by the frame at `duration/2` from `AVAssetImageGenerator` (`appliesPreferredTrackTransform = YES`). | Base64 with 64-char line breaks. |
| `width`, `height` | Size of the **thumbnail**, not of the track | Display orientation, because the transform is applied. |
| `duration` | `CMTimeGetSeconds(asset.duration)*1000` (ms, number) | Set **only** when a video frame thumbnail succeeds. Audio files get no duration. |

Bugs: `if (options[@"getThumb"])` is a truthiness check on an NSNumber, so `{getThumb:false}` still makes a thumbnail. There is no `make`/`model`/track info/codec/fps. Input must be a plain path (`fileExistsAtPath`), so `file://` URLs and security-scoped URLs fail.

### Android: how it gets the keys
It uses `wseemann:FFmpegMediaMetadataRetriever:1.0.+` (bundles FFmpeg native libs), not the platform `MediaMetadataRetriever`. It calls `setDataSource(path)` with a plain path only (`new File(path).exists()` check), so it does **not support `content://`**. It runs on one `new Thread()` per call.

| Returned key | Source | Note |
|---|---|---|
| `album, album_artist, comment, copyright, creation_time, disc, encoder, encoded_by, genre, language, performer, publisher, service_name, service_provider, track, variant_bitrate, icy_metadata, framerate, chapter_start_time, chapter_end_time, artist, composer, title, date, duration, rotation` | `mmr.extractMetadata(<string key>)` | All values are **strings**. `duration` is ms as a string. |
| (early exit) | if both `METADATA_KEY_AUDIO_CODEC` and `VIDEO_CODEC` are null, it returns `{}` | |
| `thumb`, `width`, `height` | `getFrameAtTime()` (representative frame), rotated by `rotation`, PNG → base64 | `width`/`height` are the thumbnail's size. |
| `createTime` | intended alias of `creation_time` | **Never filled**: it checks `hasKey("createTime")` instead of `creation_time`. |

Bugs: on the early-exit path it calls `resolve` + `release()`, then `finally` calls `resolve` + `release()` again. All exceptions are swallowed, so the result is partial with no error.

**Takeaway.** The prior art is thumbnail-centric (cost C on every call) and returns different shapes on each platform (numbers vs strings, different key names). It covers neither `content://`, PHAsset nor MediaStore. Do not copy its shape.

---

## 1. iOS: plain file URL (`file://`, security-scoped from `UIDocumentPickerViewController`)

| Field | API | Default / needs | Cost | Min iOS | Gotchas |
|---|---|---|---|---|---|
| logical size | `URLResourceKey.fileSizeKey` / `attributesOfItem[.size]` | sandbox access only | A | 4 / 2 | nil for directories/packages. For a not-downloaded iCloud placeholder the value may be the placeholder size (**unverified**). |
| on-disk size | `.totalFileAllocatedSizeKey`, `.fileAllocatedSizeKey` | — | A | 5 | Includes metadata; differs from logical size on APFS clones / sparse files ([doc](https://developer.apple.com/documentation/foundation/urlresourcekey/totalfileallocatedsizekey)). |
| type | `.contentTypeKey` → `UTType` | — | A | 14 | Based on the extension, not sniffed. `.typeIdentifierKey` is **deprecated in iOS 27.3** ([doc](https://developer.apple.com/documentation/foundation/urlresourcekey/typeidentifierkey)). |
| name | `.nameKey`, `.localizedNameKey` | — | A | 4 | `localizedName` may hide the extension. |
| created / modified | `.creationDateKey`, `.contentModificationDateKey` / `attributesOfItem[.creationDate/.modificationDate]` | **Required Reason API**: declare the `NSPrivacyAccessedAPICategoryFileTimestamp` reason in `PrivacyInfo.xcprivacy` ([doc](https://developer.apple.com/documentation/foundation/urlresourcekey/creationdatekey), [list](https://developer.apple.com/documentation/bundleresources/describing-use-of-required-reason-api)) | A | 4 | These are file-system dates, not the capture date. A copy made by the picker gets fresh dates. The FS may clamp the creation date to ≤ the modification date ([doc](https://developer.apple.com/documentation/foundation/urlresourcekey/creationdatekey)). |
| iCloud state | `.isUbiquitousItemKey`, `.ubiquitousItemDownloadingStatusKey` (`notDownloaded/downloaded/current`) | — | A | 5 / 7 | Use it to decide whether a B/C read will block on a download. To start the download: `FileManager.startDownloadingUbiquitousItem(at:)` ([doc](https://developer.apple.com/documentation/foundation/filemanager/startdownloadingubiquitousitem(at:))). |
| stable ids | `.fileContentIdentifierKey` (APFS, only clones share it), `.documentIdentifierKey` (survives moves and safe-saves, per volume) | — | A | 14 / 8 | Good dedupe keys within one volume ([doc](https://developer.apple.com/documentation/foundation/urlresourcekey/filecontentidentifierkey), [doc](https://developer.apple.com/documentation/foundation/urlresourcekey/documentidentifierkey)). |

Security-scoped URLs:
- `UIDocumentPickerViewController(forOpeningContentTypes:asCopy:)` is iOS 14+ ([doc](https://developer.apple.com/documentation/uikit/uidocumentpickerviewcontroller/init(foropeningcontenttypes:ascopy:))).
- `asCopy: true` gives you a copy in your sandbox. No scope is needed, but the timestamps are those of the copy.
- `asCopy: false` gives an open-in-place URL. Wrap **every** read, including `resourceValues`, in a balanced `startAccessingSecurityScopedResource()` / `stopAccessingSecurityScopedResource()` pair. A leaked scope leaks kernel resources, and the app can then lose the ability to add sandbox extensions until relaunch ([doc](https://developer.apple.com/documentation/foundation/url/startaccessingsecurityscopedresource())).
- For file-provider files, read through `NSFileCoordinator.coordinate(readingItemAt:)`. It is synchronous and blocks the thread ([doc](https://developer.apple.com/documentation/foundation/nsfilecoordinator/coordinate(readingitemat:options:error:byaccessor:))). Whether a coordinated read always materialises a dataless file: **unverified**.
- `resourceValues(forKeys:)` caches its results on the `URL` instance. Values read from the main thread are flushed on the next run-loop turn ([doc](https://developer.apple.com/documentation/foundation/url/resourcevalues(forkeys:))). Use a fresh URL or `removeAllCachedResourceValues()` after a download.

## 2. iOS: images via ImageIO (`CGImageSourceCreateWithURL` + `CGImageSourceCopyPropertiesAtIndex`)

| Field | Property key | Default / needs | Cost | Min iOS | Gotchas |
|---|---|---|---|---|---|
| pixel size | `kCGImagePropertyPixelWidth/Height` | — | B | 4 | Stored orientation, **before** EXIF rotation. Swap them for orientations 5–8. |
| orientation | `kCGImagePropertyOrientation` (1–8) | — | B | 4 | |
| capture date | `{Exif}.DateTimeOriginal` + `OffsetTimeOriginal` | — | B | 4 | Local time with no zone unless the offset tag is present. |
| make / model / lens | `{TIFF}.Make/Model`, `{ExifAux}`/`{Exif}.LensModel` | — | B | 4 | |
| GPS | `kCGImagePropertyGPSDictionary` | Present only if the file still contains it. For PHPicker copies, see §4. | B | 4 | Lat/long are unsigned + `LatitudeRef`/`LongitudeRef`. |
| colour | `kCGImagePropertyColorModel`, `ProfileName`, `Depth`, `HasAlpha` | — | B | 4 | |
| HDR gain map | `CGImageSourceCopyAuxiliaryDataInfoAtIndex(src, i, kCGImageAuxiliaryDataTypeHDRGainMap)`; ISO 21496-1: `…ISOGainMap` | — | B→C (returns the map's data) | 11 (fn), 14.1 (HDRGainMap), 18 (ISOGainMap) | ([doc](https://developer.apple.com/documentation/imageio/kcgimageauxiliarydatatypehdrgainmap), [doc](https://developer.apple.com/documentation/imageio/kcgimageauxiliarydatatypeisogainmap)). To know only whether a gain map is present, check for a non-nil result and drop the data. Whether that avoids copying the map: **unverified**. |
| frame count | `CGImageSourceGetCount` | — | B | 4 | Multi-frame HEIC/GIF. |

Header-only claim:
- `kCGImageSourceShouldCache` controls whether the **decoded** image is cached. It defaults to `true` on 64-bit, so pass `false` explicitly ([doc](https://developer.apple.com/documentation/imageio/kcgimagesourceshouldcache)).
- Apple does not document "properties do not decode pixels". This is long-standing practice ([oleb.net 2011](https://oleb.net/blog/2011/09/accessing-image-properties-without-loading-the-image-into-memory/)).
- `[exp]` JPEG 8000×6000, 2.95 MB, with EXIF + GPS: an incremental `CGImageSource` reported size + EXIF + GPS after the **first 1 KiB (0.03 %)**. So for JPEG it is class B.
- HEIC: the incremental source gave no properties until the data was complete, so this method cannot measure it. Class B for HEIC is **unverified** by experiment. HEIF keeps `meta`/`iinf`/`iloc` near the start by convention.

## 3. iOS: AV media via `AVURLAsset` (async `load`, iOS 15+)

The synchronous properties (`duration`, `tracks`, `preferredTransform`, `nominalFrameRate`, `formatDescriptions`, `creationDate`…) are **deprecated in iOS 16**. Use `try await asset.load(.duration, .metadata)` (iOS 15) and `asset.loadTracks(withMediaType:)` (iOS 15) ([doc](https://developer.apple.com/documentation/avfoundation/avasynchronouskeyvalueloading/load(_:isolation:)), [doc](https://developer.apple.com/documentation/avfoundation/avasset/duration)).

| Field | API | Default / needs | Cost | Min iOS | Gotchas |
|---|---|---|---|---|---|
| duration | `asset.load(.duration)` | — | B | 15 (async) | For MP4/MOV it comes from `mvhd`. `AVURLAssetPreferPreciseDurationAndTimingKey: true` can force a scan of the media for **other** containers (MP3, ADTS…) → C ([doc](https://developer.apple.com/documentation/avfoundation/avurlassetpreferprecisedurationandtimingkey)). Leave it `false` for metadata. |
| natural size | `track.load(.naturalSize)` | — | B | 15 | Pre-transform. |
| rotation | `track.load(.preferredTransform)` → `atan2(b,a)` | — | B | 15 | Display size = `naturalSize.applying(transform)` (use absolute values). |
| fps | `track.load(.nominalFrameRate)` | — | B | 15 | Nominal. For VFR, use `minFrameDuration` too. |
| bitrate | `track.load(.estimatedDataRate)` | — | B | 15 | Per track (bits/s). |
| codec | `track.load(.formatDescriptions)` → `CMFormatDescriptionGetMediaSubType` (FourCC `avc1`, `hvc1`, `mp4a`…) | — | B | 15 | A track can have several descriptions ([doc](https://developer.apple.com/documentation/avfoundation/avassettrack/formatdescriptions)). |
| audio sample rate / channels | `CMAudioFormatDescriptionGetStreamBasicDescription(fd)` → `mSampleRate`, `mChannelsPerFrame` | — | B | 15 | |
| HDR / colour | `CMFormatDescriptionGetExtension(fd, kCMFormatDescriptionExtension_TransferFunction / ColorPrimaries)`; `track.load(.mediaCharacteristics)` contains `.containsHDRVideo` | — | B | 15 (14 for the HDR characteristic, **unverified**) | |
| title / artist / album / artwork / creationDate | `asset.load(.commonMetadata)` / `.metadata`, filter with `AVMetadataItem.metadataItems(from:filteredByIdentifier:)` | — | B (artwork bytes can be large) | 15 | Artwork is `dataValue` and can be MBs; make it a separate call. |
| location | `.quickTimeMetadataLocationISO6709` (`com.apple.quicktime.location.ISO6709`), fallback `.commonIdentifierLocation` (MP4 `©xyz`) | — | B | 8 (identifier) | ISO 6709 string such as `+37.7749-122.4194+000.000/`. Parse it yourself ([doc](https://developer.apple.com/documentation/avfoundation/avmetadataidentifier/quicktimemetadatalocationiso6709)). |
| make / model / software | `.quickTimeMetadataMake/Model/Software`, common `make`/`model` | — | B | 8 | |
| capture date | `.quickTimeMetadataCreationDate` (has a zone), fallback `asset.load(.creationDate)` (from `mvhd`, UTC) | — | B | 15 | |

`[exp]` 60 s, 1080p, 151.5 MB H.264+AAC MP4. All the fields above were loaded through a counting `AVAssetResourceLoader`:

| Layout | Bytes AVFoundation pulled | Ranges |
|---|---|---|
| `moov` at start (faststart) | 131 KB (0.087 %) | `[0,131072)` |
| `moov` at end | 184 KB (0.121 %) | `[0,65536)`, then `[151388160, EOF)` |

So `moov`-at-end costs one extra seek on local storage. It is still class B, not a full read. Over a network (HTTP range) it adds one round trip.

iCloud: if `.ubiquitousItemDownloadingStatusKey != .current`, `AVURLAsset` on the path either fails (dataless placeholder) or triggers a download, depending on file-provider behaviour (**unverified**). Gate the call on the status (A) and return "not local" instead of blocking.

## 4. iOS: Photos (`PHAsset`, `PHAssetResource`) and `PHPickerViewController`

### 4a. `PHAsset` (requires `.authorized`, or `.limited` for selected assets)

All rows are cost **A**: properties come from the Photos DB.

| Field | API | Min iOS | Gotchas |
|---|---|---|---|
| id | `localIdentifier` (PHObject) | 8 | Device-local. Use `PHCloudIdentifier` across devices. |
| type / subtypes | `mediaType`, `mediaSubtypes` (bitmask: panorama, HDR, live, screenshot, HFR, timelapse, cinematic, spatial…) | 8 | ([doc](https://developer.apple.com/documentation/photos/phasset/mediasubtypes)) |
| content type | `contentType` (`UTType`) | **26** | ([doc](https://developer.apple.com/documentation/photos/phasset/contenttype)) |
| pixel size | `pixelWidth/Height` | 8 | Size of the **current (edited)** version, display-oriented ([doc](https://developer.apple.com/documentation/photos/phasset/pixelwidth)). |
| duration | `duration` (s) | 8 | 0 for photos. |
| dates | `creationDate`, `modificationDate`; `addedDate` (**26**) | 8 / 26 | `creationDate` can be edited by the user. `modificationDate` changes on non-content edits too (**unverified**). |
| capture time zone | `extendedMetadata.timeZone` | **27.3** | Fetched lazily; prefetch with `PHFetchOptions.prefetchAssetExtendedMetadata` (27) ([doc](https://developer.apple.com/documentation/photos/phassetextendedmetadata/timezone)). |
| location | `location: CLLocation?` | 8 | From the DB, can be edited by the user. Readable with library auth, no location permission (**unverified** for limited mode). |
| flags | `isFavorite`, `isHidden`, `burstIdentifier`, `representsBurst`, `sourceType` (9), `playbackStyle` (11) | 8–11 | Hidden assets are not returned when the Hidden album is locked (iOS 16+ default) ([doc](https://developer.apple.com/documentation/photos/phasset/ishidden)). |
| edits | `hasAdjustments`, `adjustmentFormatIdentifier` (15), `adjustmentsState` (18) | 15 / 18 | |
| caption / keywords / original filename | `extendedMetadata.caption/keywords/originalFilename` | **27** | ([doc](https://developer.apple.com/documentation/photos/phassetextendedmetadata)) |
| rating | `rating` | **27** | |

### 4b. `PHAssetResource.assetResources(for:)` (A, same auth)

| Field | API | Min iOS | Gotchas |
|---|---|---|---|
| filename | `originalFilename` (9, **deprecated 27.0**, "use `filename`"); `filename` (**27**) | 9 / 27 | ([doc](https://developer.apple.com/documentation/photos/phassetresource/originalfilename)) |
| type id | `uniformTypeIdentifier` (9, **deprecated 27.3**); `contentType` (**26**) | 9 / 26 | |
| role | `type` (`.photo`, `.video`, `.pairedVideo`, `.fullSizePhoto`, `.adjustmentData`…) | 9 | Several resources per asset. Choose `.fullSizePhoto/.fullSizeVideo` if edited, else `.photo/.video`. |
| resource pixel size | `pixelWidth/Height` | **16** | ([doc](https://developer.apple.com/documentation/photos/phassetresource/pixelwidth)) |
| byte size | `dataSize` (public) | **27** | `nil` = unknown, not 0. It may be unknown until the resource is generated ([doc](https://developer.apple.com/documentation/photos/phassetresource/datasize-5lxva)). |
| byte size, < iOS 27 | `resource.value(forKey: "fileSize")` (KVC, **undocumented / private**) | — | Works in practice (**unverified** officially). It is a private-API risk. Use `dataSize` when `#available(iOS 27, *)`. |

Reading the bytes: `PHAssetResourceManager.requestData(for:options:)` is **C**. With `isNetworkAccessAllowed = false` (the default), an iCloud-only original fails with an error instead of downloading. With `true`, it downloads and reports `progressHandler` ([doc](https://developer.apple.com/documentation/photos/phassetresourcerequestoptions/isnetworkaccessallowed), [doc](https://developer.apple.com/documentation/photos/phassetresourcemanager/requestdata(for:options:datareceivedhandler:completionhandler:))). If you need "is the original local?", try a no-network request and treat the network error as "not local". This costs one failed request, and there is no public A-class flag (**unverified** that no such flag exists in iOS 27).

### 4c. Access levels

| Status | What fetches return |
|---|---|
| `.authorized` | Everything (hidden only if unlocked). |
| `.limited` (iOS 14+) | Only user-selected assets + assets your app created ([doc](https://developer.apple.com/documentation/photos/phauthorizationstatus/limited)). Set `PHPhotoLibraryPreventAutomaticLimitedAccessAlert` to stop the auto prompt. |
| `.addOnly` | Nothing readable. |
| `.denied` / `.notDetermined` | Nothing. `PHAsset.fetchAssets(withLocalIdentifiers:)` returns an empty result. |

### 4d. `PHPickerViewController` (iOS 14+, **no permission**)

| Field | How | Cost | Min iOS | Gotchas |
|---|---|---|---|---|
| asset id | `PHPickerResult.assetIdentifier` | A | 14 | Non-nil only if the configuration is `PHPickerConfiguration(photoLibrary: .shared())` ([doc](https://developer.apple.com/documentation/photosui/phpickerconfiguration-swift.struct/init(photolibrary:))). It gives **no** access by itself: `PHAsset` fetches still need auth (§4c). |
| type candidates | `itemProvider.registeredContentTypes` / `registeredTypeIdentifiers` | A | 14 | |
| file + all its metadata | `itemProvider.loadFileRepresentation(forTypeIdentifier:)` (11) / `(for:openInPlace:)` (16) → temp copy, **deleted when the handler returns** | **C** (copy; iCloud originals download inside the picker) | 11 / 16 | ([doc](https://developer.apple.com/documentation/foundation/nsitemprovider/loadfilerepresentation(fortypeidentifier:completionhandler:))). Read ImageIO/AV metadata (§2/§3) inside the handler or move the file first. |
| transcoding | `preferredAssetRepresentationMode`: `.automatic` (default), `.current` (avoid transcoding), `.compatible` | — | 14 | `.automatic`/`.compatible` can transcode (e.g. HEVC→H.264, HEIC→JPEG), which changes size, codec and metadata ([doc](https://developer.apple.com/documentation/photosui/phpickerconfiguration-swift.struct/preferredassetrepresentationmode)). Use `.current` for faithful metadata. |
| GPS in the copy | Kept by default. **iOS 17+**: the picker's "Options" menu lets the **user** remove location (and captions) per pick ([WWDC23 10107](https://developer.apple.com/wwdc23/10107), Apple engineer in [WebKit bug 257534](https://bugs.webkit.org/show_bug.cgi?id=257534)). **iOS 27**: the app can force removal with `PHPickerConfiguration.metadataOptions = [.removeLocation, .removeCaptions, .removeKeywords, .removeAppleReferenceImage]`; the default is `[]` ([doc](https://developer.apple.com/documentation/photosui/phpickermetadataoptions)). | B (after the copy) | 17 / 27 | The app cannot detect whether the user removed location. A missing GPS dictionary is ambiguous. |

---

## 5. Android: file paths (`java.io.File`, NIO)

| Field | API | Needs | Cost | Min API | Gotchas |
|---|---|---|---|---|---|
| size | `File.length()` / `Files.readAttributes(p, BasicFileAttributes::class.java).size()` | Path must be readable: app dirs always; shared storage on 30+ via FUSE only for media you may read ([doc](https://developer.android.com/training/data-storage/shared/media#direct-file-paths)) | A | 1 / **26** (NIO) | `File.length()` returns 0 on error instead of throwing. |
| modified | `lastModified()` / `lastModifiedTime()` | — | A | 1 / 26 | |
| created | `BasicFileAttributes.creationTime()` | — | A | 26 | **On Android this is `lastModifiedTime()`.** libcore supports birthtime only on Darwin ([aosp UnixFileAttributes](https://android.googlesource.com/platform/libcore/+/refs/heads/main/ojluni/src/main/java/sun/nio/fs/UnixFileAttributes.java), [UnixNativeDispatcher.c](https://android.googlesource.com/platform/libcore/+/refs/heads/main/ojluni/src/main/native/UnixNativeDispatcher.c)). Do not expose it as a creation date. |
| type | none in FS. Use `MimeTypeMap.getMimeTypeFromExtension` (extension) or sniff with `ExifInterface`/MMR | — | A / B | 1 | |

## 6. Android: SAF / DocumentsProvider `content://` (`ACTION_OPEN_DOCUMENT`, `GET_CONTENT`)

All rows: `ContentResolver.query(uri, projection, null, null, null)`, cost **A** (a provider row; the provider may itself make a network call).

| Field | Column | Needs | Min API | Gotchas |
|---|---|---|---|---|
| name | `OpenableColumns.DISPLAY_NAME` (`_display_name`) | the URI grant | 1 | Any openable provider must support it ([doc](https://developer.android.com/reference/android/provider/OpenableColumns)). |
| size | `OpenableColumns.SIZE` (`_size`) | grant | 1 | **"Null if unknown"**. Use `cursor.isNull()` before `getLong` (else you get 0). Fallback: `openAssetFileDescriptor(uri,"r").length`, which can be `UNKNOWN_LENGTH` (−1) for pipes. |
| MIME | `DocumentsContract.Document.COLUMN_MIME_TYPE` or `ContentResolver.getType(uri)` | grant | 19 | |
| modified | `COLUMN_LAST_MODIFIED` (ms) | grant | 19 | "required, and may be null if unknown" ([doc](https://developer.android.com/reference/android/provider/DocumentsContract.Document)). |
| flags | `COLUMN_FLAGS`: `FLAG_VIRTUAL_DOCUMENT` (24) means no byte stream in this MIME (use `openTypedAssetFileDescriptor`). `FLAG_PARTIAL` (29) means still downloading. `FLAG_SUPPORTS_THUMBNAIL`, `FLAG_SUPPORTS_METADATA` (29) | grant | 19 | Only for `DocumentsContract.isDocumentUri(ctx, uri)`. `GET_CONTENT` URIs from non-SAF providers expose only `OpenableColumns`. |
| sync state | `COLUMN_CONTENT_SYNC_STATE_FLAGS` (`SYNC_STATE_FLAG_AVAILABLE_LOCALLY`…) | grant | **37** | Optional column; null if not provided. Useful for "is local?" on cloud providers. |
| provider metadata | `DocumentsContract.getDocumentMetadata(resolver, uri)` (EXIF/ID3-like bundle) | `FLAG_SUPPORTS_METADATA` | 29 | Provider-dependent. Treat as B. |
| no created date | — | — | — | SAF has no creation date. Get it from the content (EXIF/MMR) only. |

Persisting access: `takePersistableUriPermission(uri, FLAG_GRANT_READ_URI_PERMISSION)` works only for grants that carry `FLAG_GRANT_PERSISTABLE_URI_PERMISSION` (`ACTION_OPEN_DOCUMENT` does; `GET_CONTENT` generally does not, **unverified** per provider). Opening a cloud document (`openFileDescriptor`) can block until the provider downloads it. Every B/C read on SAF can be a network read.

## 7. Android: MediaStore items

### 7a. Columns (`MediaStore.MediaColumns` unless noted). API levels from the reference pages ([MediaColumns](https://developer.android.com/reference/android/provider/MediaStore.MediaColumns), [ImageColumns](https://developer.android.com/reference/android/provider/MediaStore.Images.ImageColumns)).

All rows are cost **A**: the values are indexed by the media scanner.

| Column | Min API in `MediaColumns` | Notes |
|---|---|---|
| `_ID`, `DISPLAY_NAME`, `SIZE`, `MIME_TYPE`, `DATE_ADDED` (s), `DATE_MODIFIED` (s), `TITLE`, `DATA` | 1 | `DATA` is a path. It is read-only for apps targeting 30+. It may be unusable, so prefer `openFileDescriptor`. |
| `WIDTH`, `HEIGHT` | 16 | Stored dimensions (pre-rotation). |
| `DATE_TAKEN` (**ms**), `ORIENTATION` (0/90/180/270), `DURATION` (ms) | **29** in MediaColumns | On < 29 use `Images/Video.*Columns.DATE_TAKEN`, `ImageColumns.ORIENTATION`, `Video/AudioColumns.DURATION` (same strings). `DATE_TAKEN` for images needs EXIF `DateTimeOriginal` **and** `OffsetTimeOriginal` to be exact. |
| `RELATIVE_PATH`, `VOLUME_NAME`, `OWNER_PACKAGE_NAME`, `IS_PENDING`, `BUCKET_ID/DISPLAY_NAME`, `DOCUMENT_ID/INSTANCE_ID/ORIGINAL_DOCUMENT_ID` (XMP ids), `DATE_EXPIRES` | 29 | `OWNER_PACKAGE_NAME` is filtered by package visibility on 34+. `ACCESS_MEDIA_OWNER_PACKAGE_NAME_PERMISSION` is 35. |
| `RESOLUTION` (string "W × H"), `BITRATE`, `CAPTURE_FRAMERATE` (float), `NUM_TRACKS`, `GENERATION_ADDED/MODIFIED`, `IS_FAVORITE`, `IS_TRASHED`, `IS_DOWNLOAD`, `IS_DRM`, `XMP` (blob), `ALBUM/ARTIST/AUTHOR/COMPOSER/GENRE/YEAR/WRITER/…` | **30** | `XMP`: "any location details are redacted". Generation numbers are the robust change tokens: check `MediaStore.getVersion()` (29) first, then `getGeneration()` (30). |
| `ImageColumns.EXPOSURE_TIME`, `F_NUMBER`, `ISO`, `SCENE_CAPTURE_TYPE` | 30 | Images only. |
| `INFERRED_DATE` | 36 (R-ext 15) | `DATE_TAKEN` if present, else `DATE_MODIFIED`. |
| `ImageColumns.LATITUDE/LONGITUDE` | 1, **deprecated 29** | Not populated for scoped-storage apps (**unverified** exact value: null vs 0). Use EXIF (images) or MMR (video). |
| (none) | — | No codec, colour/HDR, audio sample rate or make/model columns. Those are class B via MMR/Exif. |

### 7b. Permission matrix (reading **other apps'** media; own media needs nothing on 29+)

| Device API | Permission | Notes |
|---|---|---|
| ≤ 32 | `READ_EXTERNAL_STORAGE` (declare `maxSdkVersion="32"`) | ([doc](https://developer.android.com/about/versions/14/changes/partial-photo-video-access)) |
| 33+ | `READ_MEDIA_IMAGES` / `READ_MEDIA_VIDEO` (`READ_MEDIA_AUDIO`) | Restricted by Google Play policy to specific use cases. Play recommends the photo picker ([doc](https://developer.android.com/training/data-storage/shared/media)). |
| 34+ | `READ_MEDIA_VISUAL_USER_SELECTED` → partial access. Queries return only the selected items. The grant is temporary ("expires eventually"). | Targeting 34 without declaring it puts the app in compatibility mode (one-time full grant per session). `QUERY_ARG_LATEST_SELECTION_ONLY` is 35 (and 34 with Play system-update extension ≥ 12). |
| 29+ | **`ACCESS_MEDIA_LOCATION`** (runtime) + `MediaStore.setRequireOriginal(uri)` (29) → unredacted EXIF GPS on open | Without the permission, the opened bytes have GPS redacted. `setRequireOriginal` without it throws `UnsupportedOperationException` on use ([doc](https://developer.android.com/reference/android/provider/MediaStore#setRequireOriginal(android.net.Uri))). **Videos**: `MediaMetadataRetriever.METADATA_KEY_LOCATION` "doesn't need any additional permissions" per [doc](https://developer.android.com/training/data-storage/shared/media#location-media-captured). |

Other details:
- `ContentResolver.loadThumbnail(uri, size, signal)` is API 29 and cost C, but cheap: it is a cached system thumbnail.
- `getRedactedUri()` (31) creates a GPS-stripped URI to share.

## 8. Android: Photo Picker (`PickVisualMedia`, `ACTION_PICK_IMAGES`)

Availability:
- Native on API 30+ with Mainline (Google System Updates).
- Backport on API 19–29 and Android Go 11/12 through Play services. Add the `ModuleDependencies` manifest entry.
- Elsewhere, `androidx.activity` ≥ 1.7.0 falls back to `ACTION_OPEN_DOCUMENT`, so you get a **SAF URI**: handle it as in §6.
- Check with `PickVisualMedia.isPhotoPickerAvailable(ctx)` ([doc](https://developer.android.com/training/data-storage/shared/photopicker)).
- The returned URI looks like `content://media/picker/0/com.android.providers.media.photopicker/media/<id>`.

| Field | Column (`MediaStore.PickerMediaColumns`) | Min API (SDK-ext) | Cost | Gotchas |
|---|---|---|---|---|
| name, size, MIME, date taken (ms), duration (ms), path | `DISPLAY_NAME`, `SIZE`, `MIME_TYPE`, `DATE_TAKEN`, `DURATION_MILLIS`, `DATA` | 33 (R-ext 2) | A | `DATA` may be backed by a `CloudMediaProvider` → network I/O errors ([doc](https://developer.android.com/reference/android/provider/MediaStore.PickerMediaColumns)). |
| width, height, orientation | `WIDTH`, `HEIGHT`, `ORIENTATION` | **34 (R-ext 5)** | A | On older picker modules the columns are absent. Request the projection defensively. |
| anything else (`DATE_MODIFIED`, `BITRATE`, `XMP`, `IS_FAVORITE`…) | not exposed | — | — | The resolver's valid projection is exactly `PickerMediaColumns`. Unknown columns are only logged ([aosp PickerUriResolver](https://android.googlesource.com/platform/packages/providers/MediaProvider/+/refs/heads/main/src/com/android/providers/media/PickerUriResolver.java)). Whether they come back null or are dropped: **unverified**. Read content (MMR/Exif) for the rest. |

| Topic | Behaviour |
|---|---|
| Location | **Redacted by default** in the opened bytes. `ACCESS_MEDIA_LOCATION` does not help ([issuetracker 243294058](https://issuetracker.google.com/issues/243294058)). **API 37.1**: `MediaStore.EXTRA_REQUEST_LOCATION_METADATA_ACCESS` (boolean intent extra on `ACTION_PICK_IMAGES`) asks the picker for location. The user decides in the picker UI, and the decision is final. If granted, GPS is in the bytes opened from the picker URI ([MediaStore doc](https://developer.android.com/reference/android/provider/MediaStore#EXTRA_REQUEST_LOCATION_METADATA_ACCESS)). An androidx `PickVisualMediaRequest` wrapper for it: **unverified**. |
| `setRequireOriginal` | **Not supported** on picker URIs: `UnsupportedOperationException("Require Original is not supported for Picker URI")` for `PICKER_ID` URIs. For `GET_CONTENT`-style picker URIs it throws unless the caller holds `ACCESS_MEDIA_LOCATION` ([aosp PickerUriResolver.checkPermissionForRequireOriginalQueryParam](https://android.googlesource.com/platform/packages/providers/MediaProvider/+/refs/heads/main/src/com/android/providers/media/PickerUriResolver.java)). |
| Lifetime | The grant lasts until the device restarts or the app stops. `takePersistableUriPermission` keeps it; the cap is 5,000 grants, FIFO eviction ([doc](https://developer.android.com/training/data-storage/shared/photopicker#persist-media-file-access)). |
| Transcoding | With `setMediaCapabilitiesForTranscoding` (API 33, androidx.activity ≥ 1.11.0-alpha01), HDR videos ≤ 1 min can be returned as a transcoded SDR file. Size, codec and colour metadata then describe the transcode. |
| Read-only | Picker URIs open read-only. Other modes throw `SecurityException`. |

## 9. Android readers

### 9a. `android.media.MediaMetadataRetriever` (all keys return `String?`) ([doc](https://developer.android.com/reference/android/media/MediaMetadataRetriever))

| Key(s) | Min API | Cost |
|---|---|---|
| `DURATION` (ms), `MIMETYPE`, `NUM_TRACKS`, `TITLE/ARTIST/ALBUM/ALBUMARTIST/AUTHOR/COMPOSER/WRITER/GENRE/YEAR/DATE/CD_TRACK_NUMBER/DISC_NUMBER/COMPILATION` | 10 | B |
| `HAS_AUDIO`, `HAS_VIDEO`, `VIDEO_WIDTH/HEIGHT`, `BITRATE` | 14 | B |
| `LOCATION` (ISO 6709 from `©xyz`) | 15 | B |
| `VIDEO_ROTATION` | 17 | B |
| `CAPTURE_FRAMERATE` (float; slow-mo/capture rate, often absent) | 23 | B |
| `HAS_IMAGE`, `IMAGE_COUNT/PRIMARY/WIDTH/HEIGHT/ROTATION`, `VIDEO_FRAME_COUNT` | 28 | B (frame count may need an index scan, **unverified**) |
| `EXIF_OFFSET/LENGTH` | 29 | B |
| `COLOR_STANDARD/TRANSFER/RANGE` (`MediaFormat.COLOR_*`, HDR = `TRANSFER_ST2084/HLG`) | 30 | B |
| `SAMPLERATE`, `BITS_PER_SAMPLE`, `XMP_OFFSET/LENGTH` | 31 | B |
| `getEmbeddedPicture()` (artwork), `getFrameAtTime`, `getScaledFrameAtTime` (30), `getPrimaryImage` (28) | 10/28/30 | **C** (decode) |

Gotchas:
- There is **no** video codec / FourCC, fps (nominal) or per-track info. For those use `MediaExtractor.getTrackFormat(i)` (`KEY_MIME`, `KEY_FRAME_RATE`, `KEY_COLOR_TRANSFER`, `KEY_SAMPLE_RATE`, `KEY_CHANNEL_COUNT`) or Media3.
- `setDataSource(...)` "may be time-consuming" (doc). `setDataSource(Context, Uri)` opens `resolver.openAssetFileDescriptor(uri,"r")` on the calling thread ([aosp](https://android.googlesource.com/platform/frameworks/base/+/refs/heads/main/media/java/android/media/MediaMetadataRetriever.java)). A cloud DocumentsProvider can block there until it downloads the file. Always call it off the main thread with your own timeout and cancel strategy.
- It is not safely interruptible. Reports of hangs on files without a video track when calling `getFrameAtTime`: **unverified** (no primary source found). Guard frame calls with `HAS_VIDEO`.
- Call `close()` (AutoCloseable, 29) or `release()` (10) in `finally`. Each instance holds a native/mediaserver retriever. Since 33 it is declared to throw `IOException` (it can throw earlier too).
- `use {}` needs 29+ for `AutoCloseable`. Below that, use try/finally with `release()`.

### 9b. `androidx.exifinterface.media.ExifInterface` (prefer it over the platform `android.media.ExifInterface`)

- Reads JPEG, PNG, WebP, **HEIC (API 28+)**, DNG/CR2/NEF/NRW/ARW/RW2/ORF/PEF/SRW/RAF, **AVIF (API 31+)**. Writes JPEG/PNG/WebP only ([doc](https://developer.android.com/reference/androidx/exifinterface/media/ExifInterface)).
- Constructors: `File`, `String`, `FileDescriptor`, `InputStream`, `InputStream + STREAM_TYPE_EXIF_DATA_ONLY/FULL_IMAGE_DATA` (1.2.0). The `InputStream` constructors are "not intended to be used with an input stream that performs any networking operations".
- Tags: `TAG_DATETIME_ORIGINAL` + `TAG_OFFSET_TIME_ORIGINAL`, `TAG_MAKE`, `TAG_MODEL`, `TAG_ORIENTATION`, `TAG_IMAGE_WIDTH/LENGTH` (may be absent; use `TAG_PIXEL_X/Y_DIMENSION`), `getLatLong()`, `getAltitude()`, `TAG_XMP`, `getThumbnail()` (embedded JPEG thumb, C-lite).
- Cost:
  - JPEG: **B**. The parser walks markers until the image data.
  - HEIC/AVIF: implemented with a **`MediaMetadataRetriever`** internally (`EXIF_OFFSET/LENGTH`, `IMAGE_WIDTH/HEIGHT/ROTATION`) ([androidx source](https://github.com/androidx/androidx/blob/androidx-main/exifinterface/exifinterface/src/main/java/androidx/exifinterface/media/ExifInterface.java)). It is B, but carries MMR's latency.
  - With a non-seekable `InputStream`, HEIC/RAW wrap it in a `BufferedInputStream` with `mark(Integer.MAX_VALUE)`, which can **buffer the whole file in memory**. Pass a `FileDescriptor` from `openFileDescriptor(uri,"r")` instead (androidx checks `isSeekableFD`).
- GPS comes back only if the bytes are unredacted: §7b (`setRequireOriginal` + `ACCESS_MEDIA_LOCATION`) or §8 (picker extra on 37.1).

### 9c. Media3 `androidx.media3.inspector.MetadataRetriever` (replaces the deprecated `androidx.media3.exoplayer.MetadataRetriever.retrieveMetadata`)

- Usage: `MetadataRetriever.Builder(context, MediaItem).build().use { it.retrieveTrackGroups().await() }`. Also `retrieveDurationUs()` and `retrieveTimeline()`. It returns `ListenableFuture`s, runs at most 5 retrievals in parallel by default, and is `AutoCloseable` ([doc](https://developer.android.com/reference/kotlin/androidx/media3/inspector/MetadataRetriever), [guide](https://developer.android.com/media/media3/inspector/retrieve-metadata)).
- From `Format` you get `sampleMimeType`/`codecs` (codec), `width/height`, `rotationDegrees`, `frameRate`, `averageBitrate`, `sampleRate`, `channelCount`, `colorInfo` (HDR), and `metadata` entries such as `Mp4LocationData` and `MdtaMetadataEntry` (Apple `com.apple.quicktime.*` keys) (field list **unverified** per Media3 version).
- Cost B: extractors only, no decode. It is pure Java/Kotlin, so its behaviour is the same on every OEM, unlike MMR.
- "Not designed as a general-purpose metadata extractor for … standalone images". Use ExifInterface for images.
- Cost of adoption: it adds the Media3 dependency.

---

## 10. Cross-platform common denominator

> These are the research notes from before the package was written. Section 10
> is a proposal, not the API. `getLocation()` with a status, `hdr`, `isLocal`,
> thumbnails, hashes and `ensureLocal()` are not built. See the
> [API reference](API.md) for what the package returns.

### 10a. A/B fields available on both platforms → one typed `MediaMetadata`

| Field | iOS source (cost) | Android source (cost) | Notes |
|---|---|---|---|
| `name` | resourceValues `.nameKey` / `PHAssetResource.filename`(27)/`originalFilename` (A) | `DISPLAY_NAME` (A) | |
| `sizeBytes?` | `.fileSizeKey` / `dataSize`(27) or KVC (A) | `SIZE` / `OpenableColumns.SIZE` (A) | **Optional**: SAF and `dataSize` can be null. |
| `mimeType` / UTI | `.contentTypeKey`, `PHAsset.contentType`(26) (A) | `MIME_TYPE` / `getType` (A) | Return both MIME and UTI on iOS (`UTType.preferredMIMEType`). |
| `kind` (image / video / audio / other) | `mediaType` / UTType conformance (A) | MIME prefix (A) | |
| `width`, `height` (display-oriented) | `pixelWidth/Height` (A) / ImageIO + orientation (B) / AV naturalSize × transform (B) | MediaStore `WIDTH/HEIGHT` + `ORIENTATION` (A, 29+) / MMR / Exif (B) | Define them as **display** size and also return `rotation`. MediaStore W/H are pre-rotation; PHAsset's are display-oriented. Normalise. |
| `rotation` (0/90/180/270) | EXIF orientation / `preferredTransform` (B) | `ORIENTATION` (A, 29+) / MMR `VIDEO_ROTATION` / Exif (B) | EXIF mirror orientations (2,4,5,7) do not fit 4 values. Add a `mirrored` flag or keep the raw EXIF value. |
| `durationMs?` | `PHAsset.duration` (A) / `load(.duration)` (B) | `DURATION` (A) / MMR (B) | |
| `capturedAt?` (+ `utcOffset?`) | `PHAsset.creationDate` (A) / EXIF `DateTimeOriginal`+`OffsetTimeOriginal` / QuickTime `creationdate` (B) | `DATE_TAKEN` (A, 29+, picker 33+) / Exif / MMR `DATE` (B) | Do **not** fall back to FS creation time: Android NIO returns mtime, and iOS copies get fresh dates. |
| `modifiedAt?` | `.contentModificationDateKey` / `PHAsset.modificationDate` (A) | `DATE_MODIFIED`(s) / `COLUMN_LAST_MODIFIED`(ms) / `File.lastModified` (A) | Unit mismatch on Android (s vs ms). |
| `video.codec?` | `formatDescriptions` FourCC (B) | `MediaExtractor` `KEY_MIME` / Media3 `Format.codecs` (B) | MMR cannot do it. |
| `video.fps?` | `nominalFrameRate` (B) | `MediaExtractor KEY_FRAME_RATE` / Media3 (B); MediaStore `CAPTURE_FRAMERATE` is a different thing | |
| `bitrate?` | `estimatedDataRate` per track (B) | MediaStore `BITRATE` (A, 30+) / MMR `BITRATE` (B), whole file | Per-track vs container. Name it accordingly. |
| `audio.sampleRate?`, `audio.channels?` | ASBD (B) | MMR `SAMPLERATE` (31) / `MediaExtractor` (B) | |
| `hdr?` (transfer: sdr/pq/hlg) | format-description extensions (B) | MMR `COLOR_TRANSFER` (30) / `MediaExtractor` (B) | |
| `make?`, `model?` | EXIF TIFF / QuickTime keys (B) | Exif `Make/Model` (B); video: Media3 `MdtaMetadataEntry` (B), MMR has no key | Android video make/model needs Media3 or MediaExtractor; MMR alone will not do it. |
| `isLocal` / `isCloudOnly?` | `.ubiquitousItemDownloadingStatusKey` (A); PHAsset: only by a failed no-network request | SAF `FLAG_PARTIAL` / `COLUMN_CONTENT_SYNC_STATE_FLAGS` (37) (A); picker DATA may be cloud | Cheap hint so JS can avoid a blocking B/C call. |

### 10b. Make these lazy / optional calls (cost C, or permission-gated)

| Call | Why lazy |
|---|---|
| `getLocation()` | Permission/redaction-gated. iOS: needs Photos auth (`PHAsset.location`), or file bytes the user did not strip (picker Options iOS 17+, `metadataOptions` iOS 27). Android: `ACCESS_MEDIA_LOCATION` + `setRequireOriginal` (MediaStore), **impossible** for picker URIs below 37.1 / without `EXTRA_REQUEST_LOCATION_METADATA_ACCESS`. Return `{status: 'ok' | 'redacted' | 'absent' | 'denied'}`, not just null. |
| `getThumbnail(maxSize)` / artwork | C (decode). Use the system caches: `PHImageManager` / `QLThumbnailGenerator`; `ContentResolver.loadThumbnail` (29+), `DocumentsContract.getDocumentThumbnail`. |
| `hash(algorithm)` | C (reads the whole file). On iOS cloud originals it also downloads. Stream it in chunks, report progress, support cancel. |
| `ensureLocal()` / download original | C (network): `PHAssetResourceRequestOptions.isNetworkAccessAllowed`, `startDownloadingUbiquitousItem`, SAF open. |
| HDR gain-map details, `VIDEO_FRAME_COUNT`, precise duration for non-ISO-BMFF containers | Can turn B into C. |
| `PHAsset`/MediaStore extended fields (`isFavorite`, `burstId`, `generation*`, `ownerPackage`, caption/keywords iOS 27) | A, but platform-specific. Put them under `ios?: {…}` / `android?: {…}` sub-objects, not in the shared struct. |

---

## 11. Experiment method (`[exp]` rows)

macOS 26 (Darwin 25.5), Swift; ImageIO and AVFoundation are the same frameworks as on iOS, but byte counts on device are **unverified**.

- **Images.** I made an 8000×6000 JPEG with EXIF+TIFF+GPS through `CGImageDestination` and fed growing prefixes (256 B ×2…) to `CGImageSourceCreateIncremental`. Result: properties with size+EXIF+GPS appeared at 1024 B. HEIC: incremental sources report nothing until the data is final, so it is inconclusive.
- **Video.** I made a 60 s 1080p 20 Mb/s MP4 with ffmpeg, in two copies: `moov` at the end, and `-movflags +faststart`. A custom-scheme `AVURLAsset` used an `AVAssetResourceLoaderDelegate` that serves 64 KiB chunks and stops on `isCancelled`. It loaded duration, metadata, naturalSize, preferredTransform, nominalFrameRate, estimatedDataRate and formatDescriptions. The table in §3 lists the bytes delivered.
- Scripts: the image measurement is [`measurements/image-header-bytes.swift`](measurements/image-header-bytes.swift). The video resource-loader script was not kept; the method above is enough to rebuild it.

## 12. Unverified list (consolidated)

- iOS:
  - `fileSizeKey` on dataless iCloud placeholders.
  - Whether a coordinated read always materialises a dataless file.
  - `AVURLAsset` behaviour on a dataless file.
  - HEIC header-only reading (not measurable via the incremental API).
  - `PHAssetResource` `fileSize` KVC (private, works in practice).
  - No public "original is local" flag on PHAsset.
  - `.containsHDRVideo` min OS.
  - `PHAsset.location` under `.limited`.
  - Whether checking for a gain map avoids copying it.
- Android:
  - The value of `ImageColumns.LATITUDE/LONGITUDE` on Q+.
  - Picker projection with unknown columns (null vs dropped).
  - An androidx wrapper for `EXTRA_REQUEST_LOCATION_METADATA_ACCESS`.
  - MMR hangs on audio-only / `getFrameAtTime`.
  - `VIDEO_FRAME_COUNT` cost.
  - Persistable grants from `GET_CONTENT`.
  - Media3 `Format` field list per version.
