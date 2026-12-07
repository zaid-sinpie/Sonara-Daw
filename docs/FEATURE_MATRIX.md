# SONORA Feature Compatibility Matrix

| Subsystem | Status | Implementation Notes |
| --- | --- | --- |
| Electron Security & IPC | Implemented | `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`, typed `contextBridge` |
| Real-time Audio Engine | Implemented | `AudioContext` + `AudioWorklet` + 100ms lookahead scheduler |
| Playlist / Arrangement | Implemented | Unlimited tracks, drag/resize/split/duplicate, fades, reverse, waveform peaks, automation clips |
| Step Sequencer / Channel Rack | Implemented | 16/32/64 steps, vol/pan/pitch, swing, probability, flam, 1x-4x ratchet, pattern variations |
| Piano Roll & MIDI | Implemented | Scale highlighting, chords, quantize, velocity lane, `.mid` import/export, Web MIDI & Virtual Keyboard |
| Built-in Instruments (5) | Implemented | Sampler (with AIFF fallback + transient slicing), 808, Poly Synth, Drum Synth, Cowbell Synth |
| Built-in Effects (24) | Implemented | All 24 functional DSP effects with bypass, wet/dry, reorder, and SQLite preset persistence |
| Mixer & Bus Routing | Implemented | Master, Inserts, Sends A/B, bus routing, peak/RMS/clip meters |
| Audio Recording | Implemented | Mic/Line recording via `getUserMedia`, monitoring toggle, 24-bit WAV save into playlist |
| Offline Export | Implemented | `OfflineAudioContext` rendering: WAV (16/24/32f), MP3 (128-320), FLAC, MIDI; Song, Selection, Stems, Mixer |
| Starter Library & Templates | Implemented | 21 synthesized original WAV samples across 10 folders + 6 genre templates |
| AI Music Assistant (Optional) | Implemented | Offline deterministic melody/chord generator & mix/key analyzer |
| External VST3 Hosting | Scanner + Native Host Arch | Disk scanner active; live third-party `.vst3` DSP requires compiling `native/vst3-host` with Steinberg VST3 SDK |
| Windows MSI Installer | Implemented | `electron-builder` x64 MSI & portable build in `release/` |
