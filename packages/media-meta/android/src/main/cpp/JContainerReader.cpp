#include "JContainerReader.hpp"

#include "ContainerMediaInfo.hpp"

namespace margelo::nitro::mediameta {

jni::local_ref<JMediaInfo::javaobject> JContainerReader::read(jni::alias_ref<jni::JClass>, jint fd) {
  bool truncatedMoov = false;
  const auto info = readContainerMediaInfo(fd, truncatedMoov);
  if (truncatedMoov) jni::throwNewJavaException("java/io/EOFException", "the file ends inside its moov box");
  return info ? JMediaInfo::fromCpp(*info) : nullptr;
}

void JContainerReader::registerNatives() {
  javaClassStatic()->registerNatives({makeNativeMethod("read", JContainerReader::read)});
}

} // namespace margelo::nitro::mediameta
