package com.margelo.nitro.share

import androidx.core.content.FileProvider

/** An own class, so that the manifest entry does not conflict with the provider of another library. */
class ShareFileProvider : FileProvider()
