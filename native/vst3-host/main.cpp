/**
 * SONORA Out-of-Process Native VST3 Plugin Host (Architecture Skeleton)
 *
 * Isolates native Windows .vst3 binary execution from the Electron renderer
 * and Web Audio AudioWorklet sandbox. Communicates over stdin/stdout JSON-RPC
 * control messages + named shared-memory audio ring buffers.
 *
 * Build with Steinberg VST3 SDK:
 *   cmake -B build -DVST3_SDK_ROOT=C:/SDKs/VST3_SDK
 *   cmake --build build --config Release
 */
#include <iostream>
#include <string>

int main(int argc, char* argv[]) {
#if SONORA_HAS_VST3_SDK
  // Full VST3 hosting entrypoint when compiled with Steinberg VST3 SDK
  std::cout << "{\"status\":\"ready\",\"sdk\":true}\n";
#else
  std::cout << "{\"status\":\"unavailable\",\"sdk\":false,\"reason\":\"Compiled without VST3_SDK_ROOT\"}\n";
#endif
  return 0;
}
