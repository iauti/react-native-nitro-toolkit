package com.margelo.nitro.filetoolkit

import androidx.annotation.Keep
import com.facebook.proguard.annotations.DoNotStrip

/** Nitro creates this class by name from C++, so R8 must not remove or rename it. */
@DoNotStrip
@Keep
class HybridFileToolkitFactory : HybridFileToolkitFactorySpec() {
  private val fileSystem by lazy(LazyThreadSafetyMode.SYNCHRONIZED) { HybridFileSystem() }

  override fun getFileSystem(): HybridFileSystemSpec = fileSystem
}
