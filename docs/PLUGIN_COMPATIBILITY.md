# SONORA Plugin & VST3 Compatibility

## Built-In Native Plugins (100% Active In-Process)
- **Instruments (5)**: Sampler, 808 Bass Synthesizer, Polyphonic Synthesizer, Drum Synthesizer, Cowbell Synthesizer.
- **Audio Effects (24)**: Parametric EQ, Graphic EQ (7-Band), Compressor, Multiband Compressor, Limiter, Soft Clipper, Hard Clipper, Distortion, Saturation, Reverb, Delay, Chorus, Flanger, Phaser, Stereo Widener, Auto Filter, High-Pass Filter, Low-Pass Filter, Bitcrusher, Noise Gate, De-Esser, Transient Shaper, Pitch Shifter, Stereo Panner.

## External Windows VST3 Architecture (`electron/main/vstHostBridge.ts` & `native/vst3-host/`)

- **Why Native VST3 Plugins Cannot Run Directly Inside Electron's Renderer**: Chromium's `AudioWorkletGlobalScope` is sandboxed and cannot `LoadLibrary` native Windows C++ `.vst3` DLLs.
- **Implemented Subsystem**:
  1. `VstHostBridge` scans `C:\Program Files\Common Files\VST3`, `C:\Program Files (x86)\Common Files\VST3`, and custom directories for `.vst3` bundles, reading `moduleinfo.json` metadata when available.
  2. `native/vst3-host/` provides the CMake and C++ out-of-process host skeleton (`SonoraVstHost.exe`) designed to host `.vst3` DLLs in an isolated native process communicating via JSON-RPC and shared-memory audio buffers.
- **Honest Status**: Scanning installed `.vst3` plugins on disk works out of the box. Live audio processing of third-party `.vst3` binaries requires compiling `native/vst3-host` with the Steinberg VST3 SDK (`-DVST3_SDK_ROOT=<path>`), which is not bundled due to Steinberg's proprietary SDK license.
