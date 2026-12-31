package com.margelo.nitro.video

import android.content.Context
import android.net.Uri
import android.os.Handler
import androidx.media3.common.MediaItem
import androidx.media3.common.MimeTypes
import androidx.media3.common.util.Clock
import androidx.media3.datasource.DataSourceBitmapLoader
import androidx.media3.exoplayer.source.DefaultMediaSourceFactory
import androidx.media3.transformer.Composition
import androidx.media3.transformer.DefaultAssetLoaderFactory
import androidx.media3.transformer.DefaultEncoderFactory
import androidx.media3.transformer.EditedMediaItem
import androidx.media3.transformer.EditedMediaItemSequence
import androidx.media3.transformer.Effects
import androidx.media3.transformer.ExportException
import androidx.media3.transformer.ExportResult
import androidx.media3.transformer.ProgressHolder
import androidx.media3.transformer.Transformer
import androidx.media3.transformer.VideoEncoderSettings
import java.io.File

/**
 * One Media3 Transformer export to H.264 and AAC in MP4. Every method runs on
 * the thread of [handler], which is also the Transformer's looper.
 */
internal class Media3Export(
  private val context: Context,
  private val handler: Handler,
  private val source: Uri,
  private val output: File,
  maxSize: Int?,
  private val bitRate: Int,
) {
  private val fit = FitLongSide(maxSize)
  private var transformer: Transformer? = null
  private val progressHolder = ProgressHolder()

  // The list constructor infers the track types from the item, so audio-only and video-only sources work.
  @Suppress("DEPRECATION")
  fun start(onCompleted: (ExportResult) -> Unit, onError: (ExportException) -> Unit) {
    val encoders = DefaultEncoderFactory.Builder(context)
      .setRequestedVideoEncoderSettings(VideoEncoderSettings.Builder().setBitrate(bitRate).build())
      .setEnableFallback(true)
      .build()
    val assets = DefaultAssetLoaderFactory(
      context,
      ResolutionDecoderFactory(context),
      Clock.DEFAULT,
      DefaultMediaSourceFactory(context),
      DataSourceBitmapLoader.Builder(context).build(),
    )
    val item = EditedMediaItem.Builder(MediaItem.fromUri(source))
      .setEffects(Effects(listOf(), listOf(fit)))
      .build()
    // H.264 output is SDR: tone-map HDR sources so they do not look washed out.
    val composition = Composition.Builder(EditedMediaItemSequence.Builder(listOf(item)).build())
      .setHdrMode(Composition.HDR_MODE_TONE_MAP_HDR_TO_SDR_USING_OPEN_GL)
      .build()
    output.parentFile?.mkdirs()
    transformer = Transformer.Builder(context)
      .setLooper(handler.looper)
      .setAssetLoaderFactory(assets)
      .setEncoderFactory(encoders)
      .setVideoMimeType(MimeTypes.VIDEO_H264)
      .setAudioMimeType(MimeTypes.AUDIO_AAC)
      .addListener(object : Transformer.Listener {
        override fun onCompleted(composition: Composition, exportResult: ExportResult) = onCompleted(exportResult)
        override fun onError(composition: Composition, exportResult: ExportResult, exportException: ExportException) =
          onError(exportException)
      })
      .build()
      .also { it.start(composition, output.path) }
  }

  /** The part that is done, from 0 to 1, or `null` when Transformer does not know it yet. */
  fun progress(): Double? {
    val state = transformer?.getProgress(progressHolder) ?: return null
    return if (state == Transformer.PROGRESS_STATE_AVAILABLE) progressHolder.progress / 100.0 else null
  }

  fun cancel() {
    transformer?.cancel()
    transformer = null
  }
}
