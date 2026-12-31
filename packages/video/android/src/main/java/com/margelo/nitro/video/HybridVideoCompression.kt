package com.margelo.nitro.video

import android.content.Context
import android.net.Uri
import android.os.Handler
import android.os.HandlerThread
import androidx.annotation.Keep
import com.facebook.proguard.annotations.DoNotStrip
import androidx.media3.transformer.ExportResult
import com.margelo.nitro.core.Promise
import java.io.File
import java.io.FileNotFoundException
import java.util.concurrent.CopyOnWriteArrayList
import java.util.concurrent.atomic.AtomicBoolean

/**
 * One compression. All work runs on its own thread, which is also the
 * Transformer's looper, so the state needs no locks.
 */
@DoNotStrip
@Keep
class HybridVideoCompression internal constructor(
  private val context: Context,
  private val source: Uri,
  private val output: File,
  private val maxSize: Int?,
  private val bitRate: Int,
) : HybridVideoCompressionSpec() {
  private val started = AtomicBoolean(false)
  private val listeners = CopyOnWriteArrayList<(Double) -> Unit>()
  // Created by start, so a compression that never starts holds no thread.
  @Volatile private var handler: Handler? = null
  private var export: Media3Export? = null
  private var promise: Promise<CompressedVideo>? = null

  @Volatile override var progress: Double = 0.0
    private set

  override fun start(): Promise<CompressedVideo> {
    if (!started.compareAndSet(false, true)) {
      return Promise.rejected(VideoException.invalidState("start was called before"))
    }
    val promise = Promise<CompressedVideo>()
    val handler = Handler(HandlerThread("NitroVideo").apply { start() }.looper)
    this.handler = handler
    handler.post {
      this.promise = promise
      try {
        checkSourceExists()
        export = Media3Export(context, handler, source, output, maxSize, bitRate).also {
          it.start(onCompleted = ::complete, onError = { error -> fail(error.toVideoException()) })
        }
        handler.postDelayed(::reportProgress, PROGRESS_INTERVAL_MS)
      } catch (error: Throwable) {
        fail(error)
      }
    }
    return promise
  }

  override fun cancel() {
    handler?.post {
      if (promise == null) return@post
      export?.cancel()
      fail(VideoException.cancelled())
    }
  }

  override fun addOnProgressListener(listener: (progress: Double) -> Unit): ListenerSubscription {
    listeners.add(listener)
    return ListenerSubscription { listeners.remove(listener) }
  }

  private fun checkSourceExists() {
    try {
      context.contentResolver.openFileDescriptor(source, "r")?.close()
        ?: throw VideoException.notFound("cannot open $source")
    } catch (error: FileNotFoundException) {
      throw VideoException.notFound("$source does not exist", error)
    } catch (error: SecurityException) {
      throw VideoException.notFound("no permission to read $source", error)
    }
  }

  private fun reportProgress() {
    val export = export ?: return
    export.progress()?.let { publish(it) }
    handler?.postDelayed(::reportProgress, PROGRESS_INTERVAL_MS)
  }

  private fun publish(value: Double) {
    progress = value
    listeners.forEach { it(value) }
  }

  private fun complete(result: ExportResult) {
    val size = output.displaySize()
    val video = CompressedVideo(
      uri = Uri.fromFile(output).toString(),
      byteCount = output.length().toDouble(),
      width = (size?.width ?: 0).toDouble(),
      height = (size?.height ?: 0).toDouble(),
      durationMs = result.approximateDurationMs.toDouble(),
    )
    publish(1.0)
    finish()?.resolve(video)
  }

  private fun fail(error: Throwable) {
    output.delete()
    finish()?.reject(error)
  }

  /** Stops the thread and hands out the pending Promise once. */
  private fun finish(): Promise<CompressedVideo>? {
    val pending = promise ?: return null
    promise = null
    export = null
    handler?.removeCallbacksAndMessages(null)
    handler?.looper?.quitSafely()
    return pending
  }

  private companion object {
    const val PROGRESS_INTERVAL_MS = 100L
  }
}
