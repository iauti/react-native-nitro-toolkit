package com.margelo.nitro.video

import androidx.media3.common.ParserException
import androidx.media3.exoplayer.source.UnrecognizedInputFormatException
import androidx.media3.transformer.ExportException
import java.io.EOFException

internal fun ExportException.toVideoException(): VideoException {
  val detail = "$errorCodeName ($errorCode): ${causes().joinToString(" <- ") { it.message ?: it.javaClass.simpleName }}"
  return when {
    errorCode == ExportException.ERROR_CODE_IO_FILE_NOT_FOUND -> VideoException.notFound(detail, this)
    // A damaged file ends before its header says: READ_POSITION_OUT_OF_RANGE, or an EOFException.
    errorCode == ExportException.ERROR_CODE_IO_READ_POSITION_OUT_OF_RANGE ||
      causes().any { it is EOFException } ||
      errorCode == ExportException.ERROR_CODE_DECODING_FORMAT_UNSUPPORTED ||
      errorCode == ExportException.ERROR_CODE_DECODER_INIT_FAILED ||
      causes().any { it is UnrecognizedInputFormatException || it is ParserException } ->
      VideoException.unsupported(detail, this)
    else -> VideoException.failed(detail, this)
  }
}

private fun Throwable.causes(): List<Throwable> = generateSequence(cause) { it.cause }.take(8).toList()
