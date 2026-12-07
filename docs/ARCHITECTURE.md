# SONORA System Architecture

## Process Separation & Security

SONORA enforces strict Electron process isolation:
- **Main Process (`electron/main/`)**: Manages window lifecycle, file dialogs, `.sonora` project file atomic backups and consolidation, SQLite persistence (`sonora.db` via `sql.js`), starter sample WAV generation, and native Windows VST3 directory scanning.
- **Preload Bridge (`electron/preload/index.ts`)**: Exposes a typed `window.sonoraAPI` surface via `contextBridge` with `contextIsolation: true`, `nodeIntegration: false`, and `sandbox: true`.
- **Renderer Process (`src/`)**: React 19 + Tailwind CSS + Zustand state management, cleanly decoupled from `src/audio/` so DSP and scheduling execute without UI component coupling.

## Project File Format (`.sonora`)

Projects are stored as UTF-8 JSON (`.sonora` extension, registered in Windows MSI file associations) with audio samples referenced externally by path and optionally bundled via **Consolidate & Collect Samples** into `<ProjectFolder>/Audio/`.

## SQLite Persistence (`electron/main/database.ts`)

Stored in `%APPDATA%/sonora-daw/sonora.db`:
- `recent_projects`: Recent `.sonora` paths, BPM, timestamps.
- `samples`: Indexed local and starter sample metadata, categories, and favorite flags.
- `presets`: Saved user effect and instrument presets.
- `settings`: Custom keyboard shortcuts and user preferences.
- `recovery`: Periodic 30-second autosave snapshot for crash recovery.
