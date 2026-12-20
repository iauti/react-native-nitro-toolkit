#include <jni.h>
#include <fbjni/fbjni.h>
#include "JContainerReader.hpp"
#include "NitroMediaMetaOnLoad.hpp"

JNIEXPORT jint JNICALL JNI_OnLoad(JavaVM* vm, void*) {
  return facebook::jni::initialize(vm, []() {
    margelo::nitro::mediameta::registerAllNatives();
    margelo::nitro::mediameta::JContainerReader::registerNatives();
  });
}
