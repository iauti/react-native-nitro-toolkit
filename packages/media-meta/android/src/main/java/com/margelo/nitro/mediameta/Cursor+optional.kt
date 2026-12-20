package com.margelo.nitro.mediameta

import android.database.Cursor

/** Reads a column by name; `null` when the provider lacks the column or the value. */
internal fun Cursor.optionalString(column: String): String? {
  val index = getColumnIndex(column)
  return if (index < 0 || isNull(index)) null else getString(index)
}

internal fun Cursor.optionalLong(column: String): Long? {
  val index = getColumnIndex(column)
  return if (index < 0 || isNull(index)) null else getLong(index)
}
