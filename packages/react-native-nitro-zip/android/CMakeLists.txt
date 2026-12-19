project(NitroZip)
cmake_minimum_required(VERSION 3.9.0)

set (PACKAGE_NAME NitroZip)
set (CMAKE_VERBOSE_MAKEFILE ON)
set (CMAKE_CXX_STANDARD 20)

# Define C++ library and add all sources
add_library(${PACKAGE_NAME} SHARED
        src/main/cpp/cpp-adapter.cpp
        ../cpp/FileUri.cpp
        ../cpp/HybridZipArchiver.cpp
        ../cpp/Staging.cpp
        ../cpp/ZipReader.cpp
        ../cpp/ZipWriter.cpp
)

# 64-bit file offsets on 32-bit devices
target_compile_definitions(${PACKAGE_NAME} PRIVATE _FILE_OFFSET_BITS=64)

# Add Nitrogen specs :)
include(${CMAKE_SOURCE_DIR}/../nitrogen/generated/android/NitroZip+autolinking.cmake)

# Set up local includes
include_directories(
        "src/main/cpp"
        "../cpp"
)

find_library(LOG_LIB log)

# Link all libraries together
target_link_libraries(
        ${PACKAGE_NAME}
        ${LOG_LIB}
        android                                   # <-- Android core
        z
)
