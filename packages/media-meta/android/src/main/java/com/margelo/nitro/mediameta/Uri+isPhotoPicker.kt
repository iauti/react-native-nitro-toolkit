package com.margelo.nitro.mediameta

import android.net.Uri
import android.provider.MediaStore

/** The first path segment of `content://media/picker/0/…` and `content://media/picker_get_content/…`. */
private const val PICKER_PATH_PREFIX = "picker"

/** Whether this is a photo picker grant: readable without a permission, also for cloud media. */
internal val Uri.isPhotoPicker: Boolean
  get() = authority == MediaStore.AUTHORITY && pathSegments.firstOrNull()?.startsWith(PICKER_PATH_PREFIX) == true
