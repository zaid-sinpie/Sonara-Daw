# SONORA — Professional Digital Audio Workstation (DAW)

SONORA is a desktop Digital Audio Workstation built with **Electron**, **React + TypeScript**, **Tailwind CSS**, **Zustand**, **Web Audio API + AudioWorklet**, **Web MIDI**, **SQLite (`sql.js`)**, and **electron-builder** (Windows x64 MSI installer).

## Core Capabilities

- **Real-Time Audio Engine (`AudioContext` + `AudioWorklet`)**: Lookahead 16th-note scheduler, 44.1 kHz / 48 kHz / 88.2 kHz / 96 kHz support, configurable latency buffer hint, AudioWorklet master limiter & metering, hardware device selection.
- **Playlist / Arrangement Timeline**: Unlimited tracks (Audio, Instrument, Group, Automation), clip drag/resize/split/duplicate/trim, audio fades, reverse, pitch/stretch, waveform peak rendering, loop regions, undo/redo.
- **Channel Rack / Step Sequencer**: 16/32/64 steps, per-channel volume/pan/pitch, mute/solo, swing, step velocity, step probability, flam, 1x–4x ratchet, pattern duplication & variations, pattern-to-playlist integration.
- **MIDI Piano Roll & MIDI I/O**: Scale highlighting (`Minor`, `Major`, `Harmonic Minor`, `Phrygian`, `Pentatonic`, `Dorian`, `Mixolydian`, `Chromatic`), chord stamp tool, quantization, velocity lane, `.mid` import & export, Web MIDI hardware input + Virtual MIDI Keyboard.
- **5 Built-In Instruments**: Sampler (WAV/MP3/FLAC/OGG/AIFF decoding, start/end, reverse, loop, ADSR, transient slicing), 808 Bass Synth, Polyphonic Synth, Drum Synth, and Cowbell Synth with factory presets (Drift Phonk, Brazilian Phonk, Trap, Lo-Fi, House/EDM, Cinematic).
- **Mixer & 24 Built-In DSP Effects**: Master channel, insert channels, Send A (Reverb) & Send B (Delay), bus routing, faders, pan, peak/RMS meters, and 24 functional effects with preset saving/loading.
- **Audio Recording & Offline Export Engine**: Record microphone/line input with monitoring directly into the playlist, and render offline via `OfflineAudioContext` to 16/24/32-bit WAV, MP3 (128–320 kbps), lossless FLAC, or Standard MIDI (entire arrangement, selection, stems, or mixer channels).
- **SQLite Library & 6 Starter Templates**: Automatic original synthesized starter sample pack across 10 categories (`Kicks`, `Snares`, `Claps`, `Hi-hats`, `808s`, `Cowbells`, `Percussion`, `Vocals`, `FX`, `Atmospheres`), project consolidation, missing-sample relinking, and autosave crash recovery.

## Build & Run Instructions

### Prerequisites
- Node.js 20+ (tested on v24.18.0)
- npm 10+

### Development
```bash
npm install
npm run dev       # Starts Vite renderer dev server (port 5173)
npm start         # Builds TypeScript, Vite, Electron main/preload, and launches Electron
```

### Automated Tests
```bash
npm test          # Runs Vitest suite across DSP, encoding, MIDI, automation, SQLite, and store
```

### Build Windows MSI Installer
```bash
npm run package:msi
```
Outputs the installable Windows x64 MSI to `release/SONORA-1.0.0-win-x64.msi` and portable executable to `release/SONORA-1.0.0-win-x64-portable.exe`.

## Documentation
- **[Complete User Guide (How to Use SONORA)](docs/USER_GUIDE.md)**
- [Architecture Overview](docs/ARCHITECTURE.md)
- [Audio Engine & DSP Reference](docs/AUDIO_ENGINE.md)
- [Plugin & VST3 Compatibility](docs/PLUGIN_COMPATIBILITY.md)
- [Feature Compatibility Matrix](docs/FEATURE_MATRIX.md)
