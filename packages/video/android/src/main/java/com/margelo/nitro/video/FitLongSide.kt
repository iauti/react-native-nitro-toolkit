package com.margelo.nitro.video

import android.graphics.Matrix
import androidx.media3.common.util.Size
import androidx.media3.effect.MatrixTransformation
import kotlin.math.max
import kotlin.math.roundToInt

/**
 * Scales a frame down so that its longest side is at most [maxSize], and
 * keeps the aspect ratio. Encoders need even sizes, so both sides round to
 * an even number. The frame arrives already rotated for display.
 */
internal class FitLongSide(private val maxSize: Int?) : MatrixTransformation {
  override fun configure(inputWidth: Int, inputHeight: Int): Size = fit(inputWidth, inputHeight, maxSize)

  // The output size does the scaling; the frame keeps its full area.
  override fun getMatrix(presentationTimeUs: Long): Matrix = Matrix()

  companion object {
    fun fit(width: Int, height: Int, maxSize: Int?): Size {
      val longSide = max(width, height)
      val scale = if (maxSize != null && longSide > maxSize) maxSize.toDouble() / longSide else 1.0
      return Size(even(width * scale), even(height * scale))
    }

    private fun even(value: Double): Int = max(2, (value / 2).roundToInt() * 2)
  }
}
