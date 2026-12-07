cmake_minimum_required(VERSION 3.20)
project(SonoraVstHost LANGUAGES CXX)

set(CMAKE_CXX_STANDARD 17)
set(CMAKE_CXX_STANDARD_REQUIRED ON)

# Provide -DVST3_SDK_ROOT=<path/to/vst3sdk> to build the out-of-process Windows VST3 bridge.
if(DEFINED VST3_SDK_ROOT)
  add_subdirectory("${VST3_SDK_ROOT}" vst3sdk_build)
  add_executable(SonoraVstHost main.cpp)
  target_link_libraries(SonoraVstHost PRIVATE sdk_hosting)
  target_compile_definitions(SonoraVstHost PRIVATE SONORA_HAS_VST3_SDK=1)
else()
  message(STATUS "VST3_SDK_ROOT not set. Building protocol stub SonoraVstHost.")
  add_executable(SonoraVstHost main.cpp)
  target_compile_definitions(SonoraVstHost PRIVATE SONORA_HAS_VST3_SDK=0)
endif()
