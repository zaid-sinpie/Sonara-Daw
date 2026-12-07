# SONORA Audio Engine & DSP Architecture

## Real-Time Engine (`src/audio/AudioEngine.ts`)

1. **AudioContext & AudioWorklet**:
   - Supports `44100`, `48000`, `88200`, and `96000` Hz sample rates with configurable latency hints (`128` to `2048` samples).
   - Registers custom `AudioWorkletProcessor` DSP processors (`sonora-master-processor`, `sonora-bitcrusher-processor`, `sonora-noisegate-processor`) via Blob URLs so real-time metering, lookahead brickwall limiting, bitcrushing, and gating never block the UI thread.
2. **Lookahead Scheduler**:
   - Schedules 16th-note subdivisions 100 ms ahead against `AudioContext.currentTime` (never relying on `requestAnimationFrame` for audio timing).
   - Supports Song Mode, Pattern Mode, Loop Regions, Metronome clicks, Swing, Ratchets (1x–4x), Flams, and Step Probability.
3. **Mixer Routing Graph (`src/audio/dsp/MixerGraph.ts`)**:
   - Audio flows from Track / Sequencer Channel → Assigned Insert Channel Effect Chain → Fader + Stereo Panner → Target Bus (`Master` or any Insert Bus) + Post-fader Sends (`Send A Reverb`, `Send B Delay`) → Master Effect Chain → Master AudioWorklet Limiter → Audio Output + FFT Analyser.
4. **Offline Rendering (`src/audio/OfflineRenderer.ts`)**:
   - Reconstructs the exact `MixerGraph`, `SynthesisEngine`, automation schedules, and audio clip fades inside an `OfflineAudioContext` for bit-accurate rendering to WAV (16/24/32-bit float), MP3 (128–320 kbps via LAME), lossless FLAC (verbatim subframe encoder), and Standard MIDI.
