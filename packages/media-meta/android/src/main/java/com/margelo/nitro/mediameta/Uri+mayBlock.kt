package com.margelo.nitro.mediameta

import android.content.ContentResolver
import android.net.Uri
import android.provider.MediaStore

/** Whether another app serves this URI and may download the file before it answers. */
internal val Uri.mayBlock: Boolean
  get() = scheme == ContentResolver.SCHEME_CONTENT && (authority != MediaStore.AUTHORITY || isPhotoPicker)
