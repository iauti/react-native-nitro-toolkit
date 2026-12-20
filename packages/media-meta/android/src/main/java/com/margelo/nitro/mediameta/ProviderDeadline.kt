package com.margelo.nitro.mediameta

import android.net.Uri
import android.os.CancellationSignal
import android.os.OperationCanceledException
import java.util.concurrent.Executors
import java.util.concurrent.TimeUnit

/** Cancels calls into a content provider that do not answer. */
internal object ProviderDeadline {
  /** Long enough for a cloud provider to download a large file before it returns a descriptor. */
  private const val TIMEOUT_SECONDS = 60L
  private val timer = Executors.newSingleThreadScheduledExecutor { work ->
    Thread(work, "media-meta-deadline").apply { isDaemon = true }
  }

  /** The provider must honour the signal; one that ignores it keeps its thread until it returns. */
  fun <T> run(uri: Uri, call: (CancellationSignal) -> T): T {
    val signal = CancellationSignal()
    val timeout = timer.schedule(signal::cancel, TIMEOUT_SECONDS, TimeUnit.SECONDS)
    try {
      return call(signal)
    } catch (error: OperationCanceledException) {
      throw MediaMetaException.timeout("no answer from the provider of $uri in $TIMEOUT_SECONDS s", error)
    } finally {
      timeout.cancel(false)
    }
  }
}
