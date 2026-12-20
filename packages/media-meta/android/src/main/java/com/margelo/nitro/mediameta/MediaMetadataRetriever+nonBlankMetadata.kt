package com.margelo.nitro.mediameta

import android.media.MediaMetadataRetriever

/** `extractMetadata`, with `null` for a value that is only white space. */
internal fun MediaMetadataRetriever.nonBlankMetadata(key: Int): String? = extractMetadata(key)?.takeIf(String::isNotBlank)
