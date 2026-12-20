package com.margelo.nitro.mediameta

import java.time.Instant

/** Directory-entry or provider-row facts of a source: no bytes of the file are read. */
internal data class SourceAttributes(
  val name: String?,
  val byteCount: Long?,
  val modifiedAt: Instant?,
  val mimeType: String?,
)
