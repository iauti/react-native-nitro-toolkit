---
"@nitro-toolkit/files": patch
"@nitro-toolkit/media-meta": patch
---

files: Android `copy` uses `FileChannel.transferTo` and is about 2.7× faster for large files; content-URI imports and hashing read 64 KiB at a time. iOS `list` reads the attributes of all entries in one directory pass and no longer stats each entry again, so a listing of 300 files is several times faster.

media-meta: on iOS, a file whose type the system does not know (such as MKV) no longer fails with `permission`.
