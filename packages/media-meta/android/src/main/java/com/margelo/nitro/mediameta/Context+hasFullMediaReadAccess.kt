package com.margelo.nitro.mediameta

import android.Manifest
import android.content.Context
import android.content.pm.PackageManager
import android.os.Build

/**
 * Whether the app may read every MediaStore row of at least one media type.
 * "Selected photos" access (`READ_MEDIA_VISUAL_USER_SELECTED`) is partial and does not count.
 */
internal fun Context.hasFullMediaReadAccess(): Boolean {
  val permissions = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
    listOf(
      Manifest.permission.READ_MEDIA_IMAGES,
      Manifest.permission.READ_MEDIA_VIDEO,
      Manifest.permission.READ_MEDIA_AUDIO,
    )
  } else {
    listOf(Manifest.permission.READ_EXTERNAL_STORAGE)
  }
  return permissions.any { checkSelfPermission(it) == PackageManager.PERMISSION_GRANTED }
}
