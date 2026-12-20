package com.margelo.nitro.mediasaver

import android.net.Uri
import android.os.Build
import android.os.Environment
import android.provider.MediaStore
import androidx.annotation.RequiresApi

@RequiresApi(Build.VERSION_CODES.Q)
internal fun MediaCollection.contentUri(): Uri {
  val volume = MediaStore.VOLUME_EXTERNAL_PRIMARY
  return when (this) {
    MediaCollection.IMAGES -> MediaStore.Images.Media.getContentUri(volume)
    MediaCollection.VIDEOS -> MediaStore.Video.Media.getContentUri(volume)
    MediaCollection.AUDIO -> MediaStore.Audio.Media.getContentUri(volume)
    MediaCollection.DOWNLOADS -> MediaStore.Downloads.getContentUri(volume)
  }
}

internal fun MediaCollection.directory(): String = when (this) {
  MediaCollection.IMAGES -> Environment.DIRECTORY_PICTURES
  MediaCollection.VIDEOS -> Environment.DIRECTORY_MOVIES
  MediaCollection.AUDIO -> Environment.DIRECTORY_MUSIC
  MediaCollection.DOWNLOADS -> Environment.DIRECTORY_DOWNLOADS
}
