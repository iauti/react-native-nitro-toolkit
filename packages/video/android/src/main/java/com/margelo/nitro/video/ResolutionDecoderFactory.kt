package com.margelo.nitro.video

import android.content.Context
import android.media.metrics.LogSessionId
import android.os.Build
import android.view.Surface
import androidx.media3.common.Format
import androidx.media3.exoplayer.mediacodec.MediaCodecSelector
import androidx.media3.exoplayer.mediacodec.MediaCodecUtil
import androidx.media3.transformer.Codec
import androidx.media3.transformer.DefaultDecoderFactory

/**
 * Picks the video decoder. The hardware decoder comes first, except on
 * Unisoc chips for sources up to 1080p: there one video unit both decodes and
 * encodes, so a software decoder on the CPU makes the export about 2.5 times
 * faster (vivo V2419: 6 s against 16 s for 10 s of 1080p). On a Pixel 7a the
 * software decoder is 3 times slower than the hardware one. When the first
 * decoder fails to start, the next one is used.
 */
internal class ResolutionDecoderFactory(context: Context) : Codec.DecoderFactory {
  private val hardwareFirst = DefaultDecoderFactory.Builder(context).setEnableDecoderFallback(true).build()
  private val softwareFirst = DefaultDecoderFactory.Builder(context)
    .setEnableDecoderFallback(true)
    .setMediaCodecSelector { mimeType, secure, tunneling ->
      MediaCodecUtil.getDecoderInfos(mimeType, secure, tunneling).sortedBy { !it.softwareOnly }
    }
    .build()

  override fun createForAudioDecoding(format: Format, logSessionId: LogSessionId?): Codec =
    hardwareFirst.createForAudioDecoding(format, logSessionId)

  override fun createForVideoDecoding(
    format: Format,
    outputSurface: Surface,
    requestSdrToneMapping: Boolean,
    logSessionId: LogSessionId?,
  ): Codec {
    // Only hardware decoders tone-map HDR to SDR.
    val software = !requestSdrToneMapping && SHARED_VIDEO_UNIT && prefersSoftware(format.width, format.height)
    val factory = if (software) softwareFirst else hardwareFirst
    return factory.createForVideoDecoding(format, outputSurface, requestSdrToneMapping, logSessionId)
  }

  companion object {
    private const val SOFTWARE_MAX_PIXELS = 1920 * 1088

    // Measured on one Unisoc chip (T612). Add a chip here only after a benchmark on it.
    private val SHARED_VIDEO_UNIT = Build.VERSION.SDK_INT >= Build.VERSION_CODES.S &&
      Build.SOC_MANUFACTURER.lowercase() in setOf("spreadtrum", "unisoc")

    fun prefersSoftware(width: Int, height: Int): Boolean =
      width > 0 && height > 0 && width.toLong() * height <= SOFTWARE_MAX_PIXELS
  }
}
