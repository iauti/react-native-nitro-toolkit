package com.margelo.nitro.share

import android.content.ActivityNotFoundException
import android.content.ClipData
import android.content.Intent
import android.net.Uri
import androidx.annotation.Keep
import com.facebook.proguard.annotations.DoNotStrip
import com.facebook.react.bridge.ReactApplicationContext
import com.margelo.nitro.NitroModules
import com.margelo.nitro.core.Promise

/** Nitro creates this class by name from C++, so R8 must not remove or rename it. */
@DoNotStrip
@Keep
class HybridFileSharer : HybridFileSharerSpec() {
  private val context: ReactApplicationContext
    get() = NitroModules.applicationContext ?: throw ShareException.unavailable("React Native is not running")

  override fun shareFiles(options: ShareFilesOptions): Promise<ShareOutcome> = Promise.parallel {
    if (options.uris.isEmpty()) throw ShareException.invalidUri("uris must not be empty")
    val uris = options.uris.map(context::sharedUri)
    val intent = Intent(if (uris.size == 1) Intent.ACTION_SEND else Intent.ACTION_SEND_MULTIPLE).apply {
      type = MimeTypes.common(uris.map(::mimeType))
      if (uris.size == 1) {
        putExtra(Intent.EXTRA_STREAM, uris.single())
      } else {
        putParcelableArrayListExtra(Intent.EXTRA_STREAM, ArrayList(uris))
      }
      options.subject?.let { putExtra(Intent.EXTRA_SUBJECT, it) }
      // The read grant applies to the data and the clip, not to the extras.
      clipData = ClipData.newRawUri(null, uris.first()).apply {
        uris.drop(1).forEach { addItem(ClipData.Item(it)) }
      }
      addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
    }
    start(Intent.createChooser(intent, options.title))
    ShareOutcome.UNKNOWN
  }

  override fun openFile(options: OpenFileOptions): Promise<Unit> = Promise.parallel {
    val uri = context.sharedUri(options.uri)
    val intent = Intent(Intent.ACTION_VIEW)
      .setDataAndType(uri, options.mimeType ?: mimeType(uri))
      .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
    start(intent)
  }

  private fun mimeType(uri: Uri): String = context.contentResolver.getType(uri) ?: MimeTypes.ANY

  private fun start(intent: Intent) {
    try {
      val activity = context.currentActivity
      if (activity != null) {
        activity.startActivity(intent)
      } else {
        context.startActivity(intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
      }
    } catch (error: ActivityNotFoundException) {
      throw ShareException.noApp("no app can open this file", error)
    }
  }
}
