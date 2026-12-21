---
'@nitro-toolkit/media-meta': patch
---

Fix results found by testing real files on iOS and Android devices:

- `video.frameRate` uses the presentation duration (edit list), so B-frame clips report 24 fps and not 23.5.
- Fragmented MP4 files report duration, frame rate and bit rate on both platforms.
- On iOS, `name` keeps the Unicode form of the URI or path you pass (NFC stays NFC).
- On Android, FLAC reports `audio.codec: 'flac'`, and a file that ends inside its `moov` box rejects with `[media-meta/unreadable]`, as on iOS.
