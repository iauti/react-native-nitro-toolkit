package com.margelo.nitro.mediameta

import android.media.MediaFormat

/** The first video and audio track formats MediaExtractor found. */
internal data class TrackFormats(val video: MediaFormat?, val audio: MediaFormat?)
