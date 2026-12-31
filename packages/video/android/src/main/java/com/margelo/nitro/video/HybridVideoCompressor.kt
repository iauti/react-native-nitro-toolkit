package com.margelo.nitro.video

import androidx.annotation.Keep
import com.facebook.proguard.annotations.DoNotStrip
import com.margelo.nitro.NitroModules
import java.io.File
import java.util.UUID

/** Nitro creates this class by name from C++, so R8 must not remove or rename it. */
@DoNotStrip
@Keep
class HybridVideoCompressor : HybridVideoCompressorSpec() {
  override fun createCompression(options: CompressionOptions): HybridVideoCompressionSpec {
    val context = NitroModules.applicationContext ?: throw VideoException.unavailable("React Native is not running")
    val source = options.sourceUri.toSourceUri()
    val output = options.outputUri?.toOutputFile()
      ?: File(context.cacheDir, "nitro-video/${UUID.randomUUID()}.mp4")
    return HybridVideoCompression(
      context = context,
      source = source,
      output = output,
      maxSize = options.maxSize?.let { positiveInt(it, "maxSize") },
      bitRate = positiveInt(options.bitRate, "bitRate"),
    )
  }

  private fun positiveInt(value: Double, name: String): Int {
    if (!value.isFinite() || value < 1 || value > Int.MAX_VALUE) {
      throw VideoException.invalidOptions("$name must be a positive number, got $value")
    }
    return value.toInt()
  }
}
