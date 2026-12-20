package com.margelo.nitro.mediameta

import android.content.Context
import android.net.Uri
import android.provider.MediaStore

/**
 * Whether MediaStore may hide the row of [uri] from this app. Scoped storage hides rows the app
 * may not read instead of throwing, so "no such row" then means "no access".
 */
internal fun Context.mayHideMediaRow(uri: Uri): Boolean =
  uri.authority == MediaStore.AUTHORITY && !uri.isPhotoPicker && !hasFullMediaReadAccess()
