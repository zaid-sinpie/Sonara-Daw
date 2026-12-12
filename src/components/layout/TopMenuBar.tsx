import React, { useState } from 'react';
import {
  FilePlus2,
  FolderOpen,
  Save,
  Download,
  Undo2,
  Redo2,
  Sliders,
  Sparkles,
  Plug,
  Settings,
  Layers,
  Piano,
  FolderArchive,
  Activity,
  Keyboard,
  ChevronRight,
  Music2,
  Check,
  Library,
} from 'lucide-react';
import { useDawStore } from '@/store/useDawStore';
import { parseMidiFile } from '@/audio/dsp/MidiParser';
import { STARTER_TEMPLATE_LIST } from '@shared/presets';

export const TopMenuBar: React.FC = () => {
  const {
    project,
    currentFilePath,
    dirty,
    past,
    future,
    undo,
    redo,
    setProject,
    newBlankProject,
    newFromTemplate,
    setStatus,
    setActiveModal,
    togglePanel,
    showBrowser,
    showSequencer,
    showPianoRoll,
    showMixer,
    showVisualizers,
    showVirtualKeyboard,
    addMidiNote,
    setBpm,
  } = useDawStore();

  const [openMenu, setOpenMenu] = useState<string | null>(null);
  const [showExamplesSub, setShowExamplesSub] = useState(false);

  const handleSave = async (saveAs = false) => {
    setOpenMenu(null);
    if (!window.sonoraAPI) return;
    let targetPath = saveAs ? null : currentFilePath;
    if (!targetPath) {
      targetPath = await window.sonoraAPI.project.saveDialog(project.name);
      if (!targetPath) return;
    }
    const content = JSON.stringify(project, null, 2);
    await window.sonoraAPI.project.writeFile({
      filePath: targetPath,
      content,
      id: project.id,
      name: project.name,
      bpm: project.bpm,
    });
    useDawStore.setState({ currentFilePath: targetPath, dirty: false });
    setStatus(`Saved project to ${targetPath}`);
  };

  const handleOpen = async () => {
    setOpenMenu(null);
    if (!window.sonoraAPI) return;
    const res = await window.sonoraAPI.project.openDialog();
    if (!res) return;
    try {
      const parsed = JSON.parse(res.content);
      setProject(parsed, res.filePath);
      setStatus(`Opened project: ${parsed.name}`);
    } catch (err) {
      setStatus(`Failed to parse project file: ${(err as Error).message}`);
    }
  };

  const handleConsolidate = async () => {
    setOpenMenu(null);
    if (!window.sonoraAPI) return;
    const paths = new Set<string>();
    for (const c of project.clips) if (c.samplePath) paths.add(c.samplePath);
    for (const p of project.patterns) {
      for (const ch of p.channels) {
        if (ch.instrument.type === 'sampler' && ch.instrument.config.samplePath) {
          paths.add(ch.instrument.config.samplePath);
        }
      }
    }
    const res = await window.sonoraAPI.project.consolidate({
      projectName: project.name,
      samplePaths: Array.from(paths),
      projectJson: JSON.stringify(project, null, 2),
    });
    if (res) {
      setStatus(`Consolidated ${res.copiedCount} samples into ${res.targetDir}`);
    }
  };

  const handleImportMidi = async () => {
    setOpenMenu(null);
    if (!window.sonoraAPI) return;
    const paths = await window.sonoraAPI.samples.importDialog();
    for (const p of paths) {
      if (p.toLowerCase().endsWith('.mid') || p.toLowerCase().endsWith('.midi')) {
        const bytes = await window.sonoraAPI.fs.readFileBytes(p);
        const parsed = parseMidiFile(bytes);
        if (parsed.bpm) setBpm(parsed.bpm);
        const firstTrack = parsed.tracks[0];
        if (firstTrack) {
          for (const n of firstTrack.notes) addMidiNote(n);
          setStatus(`Imported ${firstTrack.notes.length} MIDI notes (${parsed.bpm} BPM)`);
        }
      }
    }
  };

  return (
    <header className="h-9 bg-[#111317] border-b border-[#252a34] flex items-center justify-between px-3 relative z-50">
      <div className="flex items-center gap-3">
        <div className="flex items-center gap-2 pr-2 border-r border-[#272c37]">
          <div className="w-5 h-5 rounded bg-gradient-to-br from-[#ff6b2b] to-[#d946ef] flex items-center justify-center text-[11px] font-black text-white shadow">
            S
          </div>
          <span className="font-bold tracking-wider text-xs text-[#f3f4f6]">SONORA</span>
          <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#1d212b] text-[#9aa2b1] border border-[#2c3342]">
            DAW 1.0
          </span>
        </div>

        {/* File Menu */}
        <div className="relative">
          <button
            onClick={() => {
              setOpenMenu(openMenu === 'file' ? null : 'file');
              setShowExamplesSub(false);
            }}
            className="daw-toolbar-btn"
          >
            File
          </button>
          {openMenu === 'file' && (
            <>
              <div
                className="fixed inset-0 z-40"
                onClick={() => {
                  setOpenMenu(null);
                  setShowExamplesSub(false);
                }}
              />
              <div className="absolute left-0 top-8 w-64 bg-[#181c24] border border-[#3a4254] rounded-md shadow-2xl py-1 z-[60]">
                <button
                  onClick={() => {
                    setOpenMenu(null);
                    setShowExamplesSub(false);
                    newBlankProject();
                  }}
                  className="w-full px-3 py-1.5 text-left hover:bg-[#272d3b] flex items-center gap-2"
                >
                  <FilePlus2 className="w-3.5 h-3.5 text-[#ff6b2b]" /> New Blank Project
                </button>

                {/* File -> Examples -> Options */}
                <div
                  className="relative"
                  onMouseEnter={() => setShowExamplesSub(true)}
                  onMouseLeave={() => setShowExamplesSub(false)}
                >
                  <button
                    onClick={() => setShowExamplesSub((s) => !s)}
                    className="w-full px-3 py-1.5 text-left hover:bg-[#272d3b] flex items-center justify-between gap-2"
                  >
                    <span className="flex items-center gap-2">
                      <Music2 className="w-3.5 h-3.5 text-[#a855f7]" /> Examples
                    </span>
                    <ChevronRight className="w-3.5 h-3.5 text-[#9aa2b1]" />
                  </button>

                  {showExamplesSub && (
                    <div className="absolute left-full top-0 ml-0.5 w-64 bg-[#1b2029] border border-[#3a4254] rounded-md shadow-2xl py-1 z-[70]">
                      {STARTER_TEMPLATE_LIST.map((tpl) => (
                        <button
                          key={tpl.id}
                          onClick={() => {
                            setOpenMenu(null);
                            setShowExamplesSub(false);
                            newFromTemplate(tpl.id);
                          }}
                          className="w-full px-3 py-1.5 text-left bg-[#1b2029] hover:bg-[#2a3140] flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <div className="text-xs text-[#e6e8ec] truncate">{tpl.name}</div>
                            <div className="text-[10px] text-[#8b93a3] truncate">{tpl.genre}</div>
                          </div>
                          <span className="text-[10px] font-mono text-[#ff8c5a] shrink-0">{tpl.bpm} BPM</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* File -> Browser & Library toggle */}
                <button
                  onClick={() => {
                    togglePanel('showBrowser');
                    setOpenMenu(null);
                    setShowExamplesSub(false);
                  }}
                  className="w-full px-3 py-1.5 text-left hover:bg-[#272d3b] flex items-center justify-between gap-2"
                >
                  <span className="flex items-center gap-2">
                    <Library className="w-3.5 h-3.5 text-[#22d3ee]" /> Browser &amp; Library
                  </span>
                  {showBrowser && <Check className="w-3.5 h-3.5 text-[#10b981]" />}
                </button>

                <button
                  onClick={() => {
                    setOpenMenu(null);
                    setShowExamplesSub(false);
                    setActiveModal('templates');
                  }}
                  className="w-full px-3 py-1.5 text-left hover:bg-[#252a36] flex items-center gap-2"
                >
                  <FolderOpen className="w-3.5 h-3.5 text-[#9aa2b1]" /> Recent Projects & Templates...
                </button>
                <button onClick={handleOpen} className="w-full px-3 py-1.5 text-left hover:bg-[#252a36] flex items-center gap-2">
                  <FolderOpen className="w-3.5 h-3.5 text-[#38bdf8]" /> Open Project (.sonora)
                </button>
                <button onClick={() => handleSave(false)} className="w-full px-3 py-1.5 text-left hover:bg-[#252a36] flex items-center gap-2">
                  <Save className="w-3.5 h-3.5 text-[#10b981]" /> Save Project <span className="ml-auto text-[10px] text-[#656d7c]">Ctrl+S</span>
                </button>
                <button onClick={() => handleSave(true)} className="w-full px-3 py-1.5 text-left hover:bg-[#252a36] flex items-center gap-2">
                  <Save className="w-3.5 h-3.5 text-[#9aa2b1]" /> Save As...
                </button>
                <div className="my-1 border-t border-[#262b36]" />
                <button onClick={handleConsolidate} className="w-full px-3 py-1.5 text-left hover:bg-[#252a36] flex items-center gap-2">
                  <FolderArchive className="w-3.5 h-3.5 text-[#f59e0b]" /> Consolidate & Collect Samples
                </button>
                <button onClick={handleImportMidi} className="w-full px-3 py-1.5 text-left hover:bg-[#252a36] flex items-center gap-2">
                  <Piano className="w-3.5 h-3.5 text-[#a855f7]" /> Import MIDI / Audio...
                </button>
                <div className="my-1 border-t border-[#262b36]" />
                <button onClick={() => { setOpenMenu(null); setShowExamplesSub(false); setActiveModal('export'); }} className="w-full px-3 py-1.5 text-left hover:bg-[#252a36] flex items-center gap-2 text-[#ff8c5a] font-medium">
                  <Download className="w-3.5 h-3.5" /> Export Audio / Stems / MIDI...
                </button>
              </div>
            </>
          )}
        </div>

        {/* Edit Undo/Redo */}
        <div className="flex items-center gap-1">
          <button
            onClick={undo}
            disabled={!past.length}
            className="daw-toolbar-btn disabled:opacity-35"
            title="Undo (Ctrl+Z)"
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={redo}
            disabled={!future.length}
            className="daw-toolbar-btn disabled:opacity-35"
            title="Redo (Ctrl+Y)"
          >
            <Redo2 className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Project Name */}
        <div className="text-xs text-[#cfd4de] font-medium flex items-center gap-1.5 pl-2">
          <span>{project.name}</span>
          {dirty && <span className="w-1.5 h-1.5 rounded-full bg-[#ff6b2b]" title="Unsaved changes" />}
        </div>
      </div>

      {/* View & Tool Toggles */}
      <div className="flex items-center gap-1.5">
        <button onClick={() => togglePanel('showBrowser')} className={`daw-toolbar-btn ${showBrowser ? 'active' : ''}`} title="Browser (F8)">
          <FolderOpen className="w-3.5 h-3.5" /> Browser
        </button>
        <button onClick={() => togglePanel('showSequencer')} className={`daw-toolbar-btn ${showSequencer ? 'active' : ''}`} title="Channel Rack">
          <Layers className="w-3.5 h-3.5" /> Rack
        </button>
        <button onClick={() => togglePanel('showPianoRoll')} className={`daw-toolbar-btn ${showPianoRoll ? 'active' : ''}`} title="Piano Roll (F7)">
          <Piano className="w-3.5 h-3.5" /> Piano Roll
        </button>
        <button onClick={() => togglePanel('showMixer')} className={`daw-toolbar-btn ${showMixer ? 'active' : ''}`} title="Mixer (F9)">
          <Sliders className="w-3.5 h-3.5" /> Mixer
        </button>
        <button onClick={() => togglePanel('showVisualizers')} className={`daw-toolbar-btn ${showVisualizers ? 'active' : ''}`} title="Audio Analyzers">
          <Activity className="w-3.5 h-3.5" /> Scopes
        </button>
        <button onClick={() => togglePanel('showVirtualKeyboard')} className={`daw-toolbar-btn ${showVirtualKeyboard ? 'active' : ''}`} title="Virtual MIDI Keyboard">
          <Keyboard className="w-3.5 h-3.5" /> Keys
        </button>

        <div className="h-4 w-[1px] bg-[#292f3b] mx-1" />

        <button onClick={() => setActiveModal('ai')} className="daw-toolbar-btn" title="AI Music Assistant (Offline)">
          <Sparkles className="w-3.5 h-3.5 text-[#a855f7]" /> AI Assist
        </button>
        <button onClick={() => setActiveModal('plugins')} className="daw-toolbar-btn" title="Plugin & VST3 Manager">
          <Plug className="w-3.5 h-3.5 text-[#22d3ee]" /> Plugins
        </button>
        <button onClick={() => setActiveModal('export')} className="daw-toolbar-btn" title="Export Mix / Stems">
          <Download className="w-3.5 h-3.5 text-[#10b981]" /> Export
        </button>
        <button onClick={() => setActiveModal('settings')} className="daw-toolbar-btn" title="Audio, MIDI & Shortcut Settings">
          <Settings className="w-3.5 h-3.5" />
        </button>
      </div>
    </header>
  );
};
