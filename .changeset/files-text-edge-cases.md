---
'@nitro-toolkit/files': patch
---

Fix text edge cases found by testing on iOS and Android devices:

- On Android, `writeText` keeps text after a U+0000 character. Before it was cut at the first U+0000.
- On iOS, `readText` with `utf-16le` or `utf-16be` rejects a file with an odd byte count with `[file-toolkit/invalid-operation]`, as on Android.
- On iOS, `readText` accepts a `maxByteCount` up to `2n ** 63n - 1n`.
