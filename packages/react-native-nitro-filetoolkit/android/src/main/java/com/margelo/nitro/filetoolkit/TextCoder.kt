package com.margelo.nitro.filetoolkit

import android.util.Base64
import java.nio.ByteBuffer
import java.nio.charset.Charset
import java.nio.charset.CodingErrorAction

/** Converts between the bytes of a file and the text in JavaScript. */
internal object TextCoder {
  fun decode(bytes: ByteArray, encoding: TextEncoding): String {
    val charset = charset(encoding) ?: return Base64.encodeToString(bytes, Base64.NO_WRAP)
    return try {
      charset
        .newDecoder()
        .onMalformedInput(CodingErrorAction.REPORT)
        .onUnmappableCharacter(CodingErrorAction.REPORT)
        .decode(ByteBuffer.wrap(bytes))
        .toString()
    } catch (error: Exception) {
      throw FileToolkitException.invalidOperation("file is not valid text", error)
    }
  }

  fun encode(text: String, encoding: TextEncoding): ByteArray {
    charset(encoding)?.let { return text.toByteArray(it) }
    val payload = (if (text.startsWith("data:")) text.substringAfter(',') else text)
      .filterNot(Char::isWhitespace)
    // Base64.decode skips invalid characters without an error.
    if (!isBase64(payload)) throw FileToolkitException.invalidOperation("text is not valid for base64")
    return Base64.decode(payload, Base64.DEFAULT)
  }

  private fun isBase64(text: String): Boolean {
    val content = text.trimEnd('=')
    return text.length % 4 == 0 && text.length - content.length <= 2 &&
      content.all { it in 'A'..'Z' || it in 'a'..'z' || it in '0'..'9' || it == '+' || it == '/' }
  }

  /** `null` for base64, which is not a character encoding. */
  private fun charset(encoding: TextEncoding): Charset? = when (encoding) {
    TextEncoding.UTF_8 -> Charsets.UTF_8
    TextEncoding.UTF_16LE -> Charsets.UTF_16LE
    TextEncoding.UTF_16BE -> Charsets.UTF_16BE
    TextEncoding.BASE64 -> null
  }
}
