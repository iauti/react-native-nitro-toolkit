#pragma once

#include <fbjni/fbjni.h>

#include "JMediaInfo.hpp"

namespace margelo::nitro::mediameta {

/// JNI side of `ContainerReader.kt`: runs the shared C++ MP4/MOV reader on a descriptor.
struct JContainerReader final : jni::JavaClass<JContainerReader> {
  static constexpr auto kJavaDescriptor = "Lcom/margelo/nitro/mediameta/ContainerReader;";

  static jni::local_ref<JMediaInfo::javaobject> read(jni::alias_ref<jni::JClass>, jint fd);
  static void registerNatives();
};

} // namespace margelo::nitro::mediameta
