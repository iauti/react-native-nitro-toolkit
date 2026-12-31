package com.margelo.nitro.video

import android.content.Context
import android.media.metrics.LogSessionId
import android.view.Surface
import androidx.media3.common.Format
import androidx.media3.exoplayer.mediacodec.MediaCodecSelector
import androidx.media3.exoplayer.mediacodec.MediaCodecUtil
import androidx.media3.transformer.Codec
import androidx.media3.transformer.DefaultDecoderFactory

/**
 * Picks the video decoder by source size. Up to 1080p a software decoder
 * comes first: the CPU decodes while the hardware encodes. On chips where one
 * video unit both decodes and encodes, this is about a third faster. Above
 * 1080p the hardware decoder comes first, because the CPU is too slow. When
 * the first decoder fails to start, the next one is used.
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
    val software = !requestSdrToneMapping && prefersSoftware(format.width, format.height)
    val factory = if (software) softwareFirst else hardwareFirst
    return factory.createForVideoDecoding(format, outputSurface, requestSdrToneMapping, logSessionId)
  }

  companion object {
    private const val SOFTWARE_MAX_PIXELS = 1920 * 1088

    fun prefersSoftware(width: Int, height: Int): Boolean =
      width > 0 && height > 0 && width.toLong() * height <= SOFTWARE_MAX_PIXELS
  }
}
