# SONORA — Complete User Guide

Welcome to **SONORA**, a Digital Audio Workstation (DAW) for composing, recording, arranging, mixing, processing, and exporting music on Windows.

---

## 1. Installation & Launching

### Option A: Windows MSI Installer (Recommended)
1. Run `release/SONORA-1.0.0-win-x64.msi`.
2. Follow the setup wizard. It installs SONORA and creates:
   - A **SONORA DAW** Start Menu entry and Desktop shortcut.
   - File association so double-clicking any `.sonora` project file opens it directly in SONORA.
3. Launch **SONORA DAW** from your Desktop or Start Menu.

### Option B: Portable Executable
- Run `release/SONORA-1.0.0-win-x64-portable.exe` directly without installation.

### Option C: From Source (Developers)
```bash
npm install
npm start
```

---

## 2. Workspace Layout

When SONORA opens, the workspace is organized into dockable, resizable panels:

1. **Top Menu Bar**: Access the **File** menu, **Undo / Redo**, current project title (with an orange dot when unsaved), panel visibility toggles (**Browser**, **Rack**, **Piano Roll**, **Mixer**, **Scopes**, **Keys**), and tool windows (**AI Assist**, **Plugins**, **Export**, and **Settings** gear icon).
2. **Transport Control Toolbar**:
   - **SONG** / **PAT**: Play or pause either the full Playlist arrangement (`SONG`) or just the active Channel Rack pattern (`PAT`).
   - **Stop** (`Square` icon) and **Record** (`Circle` icon).
   - **LCD Display**: Shows `Position` (`Bar:Beat:Tick`), editable **Tempo** (BPM) + **TAP** tempo button, and **Meter** (time signature numerator/denominator).
   - **Loop** & **Click**: Toggle loop region playback and the audio metronome.
   - **Clip Tools**: Split at playhead, Duplicate, Delete, **Grid Snap** selector (`Off`, `1/16 Beat`, `1/8 Beat`, `1/4 Beat`, `1 Bar`), **Zoom In / Zoom Out**, and the **Master Output Meter**.
3. **Browser & Library** (Left — toggle with `F8`): Browse built-in starter samples and local directories. Drag the divider edge to resize.
4. **Playlist / Arrangement** (Center): Multitrack song timeline for Audio, Instrument, Group, and Automation clips.
5. **Channel Rack / Step Sequencer** (Right-Top): Pattern-based drum and instrument sequencer.
6. **Piano Roll** (Right-Middle — toggle with `F7`): Melodic & harmonic MIDI note editor with scale highlighting and velocity lane.
7. **Scopes / Visualizers** (Right-Bottom — toggle via **Scopes**): Real-time Spectrum FFT, Oscilloscope, Spectrogram, Stereo Vectorscope, and Peak / RMS / Loudness (LUFS) readouts.
8. **Mixer Console & FX Rack** (Bottom — toggle with `F9`): Multi-channel faders, pan, sends, bus routing, meters, and the 24-effect DSP rack. Drag the top border to resize.
9. **Virtual & Hardware MIDI Keyboard** (Bottom dock — toggle via **Keys**): Play notes with your mouse or connected USB MIDI controllers.
10. **Bottom Status Bar**: Displays active audio backend (`AudioWorklet DSP` / `WebAudio DSP`), current status messages, missing-sample warnings, sample rate, buffer size, and track/clip/pattern counts.

---

## 3. Quick-Start: Make Your First Track in 5 Minutes

1. **Choose a Genre Example (Optional)**:
   - SONORA opens on a clean **Untitled Project**. To load a pre-built demo, click **File → Examples** and pick one of the 6 examples (e.g., **Tokyo Midnight Drift** at 132 BPM, **Favela Automotivo** at 138 BPM, **Nocturnal Trap**, **Rainy Window Lo-Fi**, **Warehouse Pulse**, or **Orbital Horizon**).
2. **Audition & Edit the Beat**:
   - Click **PAT** in the Transport Bar (or press `Space`) to loop the active pattern.
   - Click step pads in the **Channel Rack** to toggle Kick, Snare, Clap, Hi-Hat, or Cowbell triggers on/off.
3. **Edit Melodies or 808 Basslines**:
   - Click **Piano Roll** (`F7`) in the Top Menu Bar.
   - Select **808 Bass**, **Phonk Cowbell**, or **Lead / Pad** from the Piano Roll channel dropdown.
   - Click on the grid to place notes, drag edges to resize them, or right-click a note to delete it.
4. **Arrange in the Playlist**:
   - In the **Channel Rack** toolbar, click **To Playlist** (or drag the button onto a track lane) to place pattern clips onto the Playlist timeline.
   - Drag samples from the **Browser** directly onto any Playlist track to layer FX risers, vocals, or loops.
5. **Mix & Add Effects**:
   - Click any channel strip in the **Mixer Console** to select it, adjust its vertical fader and **Pan** knob, or raise its **Rev** send knob to feed **Send A (Reverb)**.
   - In the right-hand **FX Rack**, open the **+ Add Effect (24)** dropdown to insert effects such as **Saturation**, **Parametric EQ**, **Compressor**, **Soft Clipper**, or **Delay**.
6. **Export Your Finished Track**:
   - Click **Export** in the Top Menu Bar, choose **WAV**, **MP3**, **FLAC**, or **Standard MIDI**, select **Entire Arrangement**, and click **Render & Export**.

---

## 4. Detailed Feature Guides

### A. Projects, Templates, Consolidation & Crash Recovery
- **Save / Save As**: Use **File → Save Project** (`Ctrl+S`) or **Save As...** to save `.sonora` project files. Every overwrite automatically saves a timestamped backup inside a `.sonora-backups` folder next to your project.
- **Recent Projects**: Click **File → New / Templates...** to view and reopen recent projects stored in the local SQLite database.
- **Consolidate & Collect Samples**: Click **File → Consolidate & Collect Samples** and choose a destination folder. SONORA copies every referenced audio sample into `<ProjectName>/Audio/` and writes a self-contained `.sonora` project file so your project can be moved to another PC safely.
- **Autosave Recovery**: Unsaved edits are autosaved every 30 seconds. If SONORA closes unexpectedly, a recovery banner appears on the next launch allowing you to **Restore Session** or **Dismiss**.
- **Missing Sample Relinking**: If a referenced sample file was moved or deleted, the Status Bar shows a warning; click it (or open **Settings**) and click **Relink...** to locate the replacement file.

---

### B. Browser & Sample Library
SONORA automatically generates an original, royalty-free starter sample library across 10 categories: `Kicks`, `Snares`, `Claps`, `Hi-hats`, `808s`, `Cowbells`, `Percussion`, `Vocals`, `FX`, and `Atmospheres`.

- **Previewing**: Click any sample row to hear it immediately and inspect its waveform in the Browser footer.
- **Adding Local Folders**: Click the **Folder+** icon to scan any directory on your computer for `.wav`, `.mp3`, `.flac`, `.ogg`, and `.aiff` files.
- **Importing Individual Files**: Click the **Upload** icon to import audio or `.mid` files.
- **Favorites**: Click the **Star** icon on any sample to favorite it, and toggle the **Star** inside the search bar to filter favorites only.
- **Loading Samples**:
  - **Drag-and-drop** a sample onto a Playlist track to insert an Audio Clip.
  - **Drag-and-drop** onto the Channel Rack (or click the **+** button on the sample row) to create a new Sampler channel.
  - Click **ARR** on a sample row to drop it onto the Playlist at the current playhead position.

---

### C. Playlist / Arrangement Timeline
- **Adding & Managing Tracks**: Use **+ Inst Track**, **+ Audio Track**, **+ Group**, or **+ Automation** in the Playlist header. Rename tracks inline, reorder them with the up/down arrows, route each track to any Mixer channel via its dropdown, and toggle **Mute**, **Solo**, or **Record Arm**.
- **Seeking & Loop Region**:
  - Click anywhere on the Bar/Beat ruler to move the playhead.
  - Hold `Shift` and click on the ruler to set the Loop End marker.
  - Toggle **Loop** in the Transport Bar (`L`) to repeat playback between the orange loop markers.
- **Working with Clips**:
  - **Move**: Drag a clip horizontally or across beats (snaps according to the Transport Bar **Snap** setting).
  - **Resize / Trim**: Drag the right edge of any clip.
  - **Split**: Select a clip, place the playhead where you want to cut, and press `B` (or click **Split** in the Transport Bar).
  - **Duplicate / Copy / Paste / Delete**: `Ctrl+D`, `Ctrl+C`, `Ctrl+V`, `Delete`.
  - **Double-click** an empty track lane to stamp the currently active pattern at that beat.
- **Audio Clip Inspector**: When an Audio Clip is selected, controls appear in the Playlist header for **Gain**, **Pitch** (semitones), **FadeIn** / **FadeOut** (beats), and **Rev** (reverse playback).

---

### D. Step Sequencer / Channel Rack
- **Patterns**: Switch patterns from the dropdown, rename them inline, or click **+** (New), **Copy** (Duplicate), or **Var** (Variation — generates a copy with rhythmic fills).
- **Step Count & Swing**: Change step length between `16`, `32`, and `64` steps, and adjust the **Swing** slider to add groove.
- **Step Pads**:
  - **Left-click** to toggle a step on/off (newly enabled steps audition immediately).
  - **Right-click** or **`Shift` + Left-click** any step to open the **Step Cell Advanced Editor** for:
    - **Velocity** (`10–127`)
    - **Probability** (`10%–100%`)
    - **Flam** toggle
    - **Ratchet** (`1x`, `2x`, `3x`, `4x` sub-triggers per step)
- **Channel Controls**: Each row has **Mute**, **Solo**, **Volume** knob, **Pan** knob, Channel Name button (opens the Instrument Editor), and Piano Roll shortcut button.
- **Save Beat Mix + Audio Version (`Save Mix + WAV`)**: Click **Save Mix + WAV** in the Channel Rack toolbar to render the active pattern/beat offline into a 24-bit stereo `.wav` file, save its `.sonora-beat.json` mix data alongside it, store it as a pattern preset in SQLite, and automatically index the `.wav` inside **Browser & Library → Saved Beats**.
- **Add Instrument Channels**: Use the bottom bar (**+ 808 Bass**, **+ Cowbell**, **+ Synth**, **+ Drum**) or drop any audio sample onto the rack.

---

### E. Piano Roll & MIDI
- **Channel Selection**: Choose which Channel Rack instrument you are editing from the top-left dropdown.
- **Scale Highlighting**: Pick a **Root Note** (`C`–`B`) and **Scale** (`Minor`, `Major`, `Harmonic Minor`, `Phrygian`, `Pentatonic Minor`, `Pentatonic Major`, `Dorian`, `Mixolydian`, `Chromatic`). In-scale rows are highlighted and marked with a cyan dot.
- **Drawing & Editing Notes**:
  - Click any grid cell to place a note (or stamp a full chord if **Chord Stamp** is changed from `Single Note` to `Minor Triad`, `Minor 7th`, `Sus2`, etc.).
  - Drag a note to move it in time or pitch; drag its right edge to resize duration.
  - Right-click a note to delete it, or select and press **Trash**.
  - Drag vertically inside the bottom **Vel** lane to adjust note velocity.
- **Quantize & MIDI Files**:
  - Click **Quantize** to snap notes to the current grid snap size.
  - Click **.MID** to export the current channel's notes as a Standard MIDI File, or use **File → Import MIDI / Audio...** to load `.mid` files.
- **Hardware & Virtual MIDI**:
  - Toggle **Keys** in the Top Menu Bar to open the Virtual MIDI Keyboard (`Oct -` / `Oct +`).
  - Any connected Web MIDI hardware keyboard is automatically detected and plays the currently selected Channel Rack instrument (and records notes into the pattern if Record is active).

---

### F. Built-In Instruments (5 Engines)
Click any channel name button in the Channel Rack to open its floating **Instrument Rack Window**, where you can also load **Factory Presets** (Drift Phonk, Brazilian Phonk, Trap, Lo-Fi, EDM, Cinematic) or click **Test Note**:

1. **Sampler**: Decodes WAV, MP3, FLAC, OGG, and AIFF. Controls for **Start**, **End**, **Pitch**, **Stretch** (`playbackRate`), **Attack / Release**, **Reverse**, **Loop**, and **Detect Transients / Chop** (automatically slices beats/loops at energy transients).
2. **808 Bass Synth**: Waveform (`sine`, `triangle`, `sawtooth`), **Sub Level**, **Distortion**, **Saturation**, **Harmonics**, **Punch Env**, **Glide**, **Cutoff**, and **Decay**.
3. **Polyphonic Synth**: Dual oscillators (`osc1`, `osc2` with mix & octave), **Unison** (`1v–4v`), **Detune**, **Noise**, resonant filter (**Cutoff / Resonance**), **LFO** (`Filter`, `Pitch`, `Amp`), and **Attack / Release**.
4. **Drum Synth**: Synthesizes `Kick`, `Snare`, `Hi-Hat`, `Clap`, and `Perc` with **Pitch**, **Decay**, **Tone**, **Punch**, **Noise**, and **Drive**.
5. **Cowbell Synth**: Classic metallic dual-square cowbell synthesizer with **Tuning**, **Metallic**, **Resonance**, **Distortion**, **Pitch Mod**, and **Decay**.

---

### G. Mixer, Routing & 24 Built-In Effects
- **Channel Strips**: SONORA includes a **Master** channel, 8 default Insert channels (plus **+ Add Insert Bus**), and two effect send buses (**Send A (Reverb)** and **Send B (Delay)**).
- **Controls per Strip**: Channel name & color picker, **Pan** knob, **Rev** send knob, vertical **Volume Fader** with dB readout, stereo **Peak/RMS Meter**, **Mute**, **Solo**, **Automate Volume** button (sparkle icon), and **Bus Output Routing** dropdown.
- **24 Built-In Audio Effects**: Select any mixer strip to manage its FX chain in the right-hand **Effect Rack**:
  - *EQ & Filter*: `Parametric EQ`, `Graphic EQ (7-Band)`, `Auto Filter`, `High-Pass Filter`, `Low-Pass Filter`
  - *Dynamics*: `Compressor`, `Multiband Compressor`, `Limiter`, `Noise Gate`, `De-Esser`, `Transient Shaper`
  - *Saturation & Distortion*: `Soft Clipper`, `Hard Clipper`, `Distortion`, `Saturation`, `Bitcrusher`
  - *Time & Space*: `Reverb`, `Delay`
  - *Modulation*: `Chorus`, `Flanger`, `Phaser`
  - *Stereo & Pitch*: `Stereo Widener`, `Pitch Shifter`, `Stereo Panner`
- **Effect Actions**: Toggle bypass (power icon), reorder effects with up/down arrows, remove effects, adjust **Wet/Dry** mix and parameters via rotary knobs (drag vertically; hold `Shift` for fine adjustment; double-click to reset), and save/load presets to SQLite via the **Save** icon.

---

### H. Automation
- Click **+ Automation** in the Playlist header (or the sparkle button on any Mixer channel) to create an Automation Clip.
- Double-click inside an Automation Clip to add breakpoints, and drag/edit curves (`linear`, `bezier`, `step`).
- During Song playback and offline export, automation clips dynamically modulate the linked audio parameter in real time.

---

### I. Audio Recording
1. Open **Settings** (gear icon) to choose your **Input / Recording Device** (microphone or audio interface).
2. Click the **Mic (Record Arm)** button on the destination Audio Track in the Playlist.
3. Click the red **Record** button (`R`) in the Transport Bar to start recording while playing back the arrangement; click it again to stop.
4. Your recorded 24-bit WAV take is automatically saved, indexed in the **Recordings** category of the Browser, and placed as an Audio Clip on your armed track.

---

### J. Exporting Audio, Stems & MIDI
Click **Export** in the Top Menu Bar (or **File → Export Audio / Stems / MIDI...**):
- **Formats**:
  - **WAV**: `16-bit PCM`, `24-bit PCM`, or `32-bit IEEE Float`
  - **MP3**: `128`, `192`, `256`, or `320 kbps`
  - **FLAC**: Lossless `.flac`
  - **Standard MIDI**: `.mid`
- **Render Scopes**:
  - **Entire Arrangement**
  - **Loop Selection Region**
  - **All Track Stems** (exports one audio file per Playlist track into a chosen folder)
  - **Individual Mixer Channels** (exports one audio file per Mixer strip into a chosen folder)
- **Sample Rate & Options**: `44,100 Hz` or `48,000 Hz`, `Stereo` or `Mono`, **Normalize Peak (-0.2 dB)**, and **TPDF Dithering**.

---

### K. Audio Visualizers (Scopes)
Click **Scopes** in the Top Menu Bar to open the real-time analyzer panel driven by the Master audio bus:
- **Spectrum**: Live FFT frequency bar analyzer.
- **Oscilloscope**: Real-time time-domain waveform view.
- **Spectrogram**: Scrolling frequency-over-time heat map.
- **Stereoscope**: Stereo goniometer / phase correlation plot.
- **Loudness Readouts**: Displays live Master **Peak (dB)**, **RMS (dB)**, and estimated **Loudness (LUFS)**.

---

### L. Optional AI Music Assistant & VST3 Plugin Manager
- **AI Assist** (Sparkle button in Top Menu Bar): Works 100% offline with no external API keys. Enter a text description (e.g., *"Aggressive dark drift phonk cowbell melody"*), pick a root key and bar count, and generate MIDI melodies or 4-bar chord progressions straight into your Piano Roll, or click **Analyze Project Key, BPM & Mix Balance** for instant mix diagnostics.
- **Plugins** (Plug icon in Top Menu Bar): Lists all 5 built-in instruments and 24 built-in effects, plus a **Scan System VST3 Folders** button to inspect `.vst3` plugins installed on your Windows machine. *(Note: Real-time audio execution of third-party native `.vst3` binaries requires compiling the separate C++ host in `native/vst3-host/` with the Steinberg VST3 SDK.)*

---

## 5. Default Keyboard Shortcuts

All shortcuts can be customized inside **Settings** (gear icon → click any binding to remap).

| Action | Default Shortcut |
| --- | --- |
| Play / Pause | `Space` |
| Stop & Reset Playhead | `Enter` |
| Record Audio Input | `R` |
| Toggle Loop Playback | `L` |
| Toggle Metronome | `M` |
| Save Project | `Ctrl+S` |
| Undo | `Ctrl+Z` |
| Redo | `Ctrl+Y` |
| Copy Selected Clips | `Ctrl+C` |
| Paste Clips at Playhead | `Ctrl+V` |
| Duplicate Selected Clips | `Ctrl+D` |
| Delete Selected Clips | `Delete` |
| Split Selected Clip at Playhead | `B` |
| Zoom In / Out | `=` / `-` |
| Toggle Grid Snap | `G` |
| Add Instrument Track | `Ctrl+T` |
| Toggle Piano Roll | `F7` |
| Toggle Browser | `F8` |
| Toggle Mixer | `F9` |

---

## 6. Troubleshooting & Tips

- **No sound or crackles / dropouts**: Click the **Settings** gear icon and select your Windows **Output Device**, switch **Sample Rate** (`44,100 Hz` or `48,000 Hz`), or increase **Buffer Size** (`512` or `1024` samples) for larger arrangements.
- **Missing Sample warning in Status Bar**: Click the warning or open **Settings** and click **Relink...** next to the missing file to point SONORA to its new location.
- **Restoring an earlier version**: Every save writes a timestamped copy inside `.sonora-backups/` next to your `.sonora` project file; autosave recovery snapshots are also stored automatically every 30 seconds.
- **Hardware MIDI keyboard not triggering notes**: Ensure your USB MIDI device is connected, click **Keys** to verify it appears under `Hardware MIDI`, and select the target Channel Rack instrument row.
