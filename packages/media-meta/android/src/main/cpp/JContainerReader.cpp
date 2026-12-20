#include "JContainerReader.hpp"

#include "ContainerMediaInfo.hpp"

namespace margelo::nitro::mediameta {

jni::local_ref<JMediaInfo::javaobject> JContainerReader::read(jni::alias_ref<jni::JClass>, jint fd) {
  const auto info = readContainerMediaInfo(fd);
  return info ? JMediaInfo::fromCpp(*info) : nullptr;
}

void JContainerReader::registerNatives() {
  javaClassStatic()->registerNatives({makeNativeMethod("read", JContainerReader::read)});
}

} // namespace margelo::nitro::mediameta
