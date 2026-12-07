import React, { useEffect, useRef, useState } from 'react';
import { TopMenuBar } from '@/components/layout/TopMenuBar';
import { TransportBar } from '@/components/layout/TransportBar';
import { StatusBar } from '@/components/layout/StatusBar';
import { SampleBrowserPanel } from '@/components/browser/SampleBrowserPanel';
import { PlaylistView } from '@/components/playlist/PlaylistView';
import { ChannelRack } from '@/components/sequencer/ChannelRack';
import { PianoRoll } from '@/components/pianoroll/PianoRoll';
import { MixerPanel } from '@/components/mixer/MixerPanel';
import { VisualizersPanel } from '@/components/visualizers/VisualizersPanel';
import { InstrumentRackWindow } from '@/components/instruments/InstrumentRackWindow';
import { VirtualKeyboard } from '@/components/modals/VirtualKeyboard';
import { ExportModal } from '@/components/modals/ExportModal';
import { SettingsModal } from '@/components/modals/SettingsModal';
import { TemplatesModal } from '@/components/modals/TemplatesModal';
import { AiAssistantModal } from '@/components/modals/AiAssistantModal';
import { PluginManagerModal } from '@/components/modals/PluginManagerModal';
import { useDawStore } from '@/store/useDawStore';
import { sonoraEngine } from '@/audio/AudioEngine';

export const App: React.FC = () => {
  const {
    showBrowser,
    showSequencer,
    showPianoRoll,
    showMixer,
    showVisualizers,
    browserWidth,
    bottomPanelHeight,
    setPanelSize,
    loadSampleLibrary,
    setProject,
    setShortcuts,
    setStatus,
  } = useDawStore();

  const [recoveryData, setRecoveryData] = useState<{ projectJson: string; savedAt: string } | null>(null);
  const draggingLeft = useRef(false);
  const draggingBottom = useRef(false);

  // Initialize audio engine, SQLite library, settings, recovery, and file association listener
  useEffect(() => {
    sonoraEngine.setCallbacks({
      getProject: () => useDawStore.getState().project,
      onBeat: (beat) => useDawStore.getState().setPlayheadFromEngine(beat),
      onMeters: (meters) => useDawStore.getState().setMetersFromEngine(meters),
    });

    sonoraEngine.init(useDawStore.getState().project.sampleRate, useDawStore.getState().bufferSize).then((st) => {
      if (st.error) setStatus(`Audio Engine notice: ${st.error}`);
      else setStatus(`SONORA Audio Engine Ready (${st.sampleRate} Hz, ${st.workletsActive ? 'AudioWorklet' : 'WebAudio'})`);
    });

    loadSampleLibrary();

    if (window.sonoraAPI) {
      window.sonoraAPI.settings.get('shortcuts', null).then((saved) => {
        if (saved) setShortcuts(saved);
      });
      window.sonoraAPI.project.getRecovery().then((rec) => {
        if (rec) setRecoveryData(rec);
      });
      const unsub = window.sonoraAPI.project.onOpenFromArg(async (filePath) => {
        const content = await window.sonoraAPI!.project.readFile(filePath);
        if (content) {
          setProject(JSON.parse(content), filePath);
          setStatus(`Opened project: ${filePath}`);
        }
      });
      return () => unsub();
    }
  }, []);

  // Periodic autosave to SQLite every 30s when dirty
  useEffect(() => {
    const id = window.setInterval(() => {
      const state = useDawStore.getState();
      if (state.dirty && window.sonoraAPI) {
        window.sonoraAPI.project.saveRecovery(JSON.stringify(state.project));
      }
    }, 30_000);
    return () => window.clearInterval(id);
  }, []);

  // Global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = async (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      const parts: string[] = [];
      if (e.ctrlKey) parts.push('Ctrl');
      if (e.shiftKey) parts.push('Shift');
      if (e.altKey) parts.push('Alt');
      parts.push(e.code);
      const combo = parts.join('+');

      const st = useDawStore.getState();
      const map = st.shortcuts;

      if (combo === map['transport.playPause'] || e.code === 'Space') {
        e.preventDefault();
        st.togglePlay();
      } else if (combo === map['transport.stop']) {
        e.preventDefault();
        st.stopPlayback();
      } else if (combo === map['transport.record']) {
        e.preventDefault();
        st.toggleRecording();
      } else if (combo === map['transport.loop']) {
        e.preventDefault();
        st.toggleLoop();
      } else if (combo === map['transport.metronome']) {
        e.preventDefault();
        st.toggleMetronome();
      } else if (combo === map['project.undo']) {
        e.preventDefault();
        st.undo();
      } else if (combo === map['project.redo']) {
        e.preventDefault();
        st.redo();
      } else if (combo === map['edit.copy']) {
        e.preventDefault();
        st.copySelectedClips();
      } else if (combo === map['edit.paste']) {
        e.preventDefault();
        st.pasteClipsAtPlayhead();
      } else if (combo === map['edit.duplicate']) {
        e.preventDefault();
        st.duplicateSelectedClips();
      } else if (combo === map['edit.delete'] || e.code === 'Delete') {
        e.preventDefault();
        st.deleteSelectedClips();
      } else if (combo === map['edit.splitClip']) {
        e.preventDefault();
        st.splitClipAtPlayhead();
      } else if (combo === map['view.zoomIn']) {
        e.preventDefault();
        st.setZoomX(st.zoomX + 10);
      } else if (combo === map['view.zoomOut']) {
        e.preventDefault();
        st.setZoomX(st.zoomX - 10);
      } else if (combo === map['view.snapToggle']) {
        e.preventDefault();
        st.setSnapBeats(st.snapBeats === 0 ? 0.25 : 0);
      } else if (combo === map['view.pianoRoll']) {
        e.preventDefault();
        st.togglePanel('showPianoRoll');
      } else if (combo === map['view.mixer']) {
        e.preventDefault();
        st.togglePanel('showMixer');
      } else if (combo === map['view.browser']) {
        e.preventDefault();
        st.togglePanel('showBrowser');
      } else if (combo === map['track.add']) {
        e.preventDefault();
        st.addTrack('instrument');
      } else if (combo === map['project.save']) {
        e.preventDefault();
        if (window.sonoraAPI) {
          let target = st.currentFilePath;
          if (!target) target = await window.sonoraAPI.project.saveDialog(st.project.name);
          if (target) {
            await window.sonoraAPI.project.writeFile({
              filePath: target,
              content: JSON.stringify(st.project, null, 2),
              id: st.project.id,
              name: st.project.name,
              bpm: st.project.bpm,
            });
            useDawStore.setState({ currentFilePath: target, dirty: false });
            st.setStatus(`Saved project to ${target}`);
          }
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Panel split resize listeners
  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      if (draggingLeft.current) {
        setPanelSize('browserWidth', Math.max(190, Math.min(440, e.clientX)));
      }
      if (draggingBottom.current) {
        const h = window.innerHeight - e.clientY - 24;
        setPanelSize('bottomPanelHeight', Math.max(170, Math.min(460, h)));
      }
    };
    const onUp = () => {
      draggingLeft.current = false;
      draggingBottom.current = false;
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
  }, []);

  return (
    <div className="h-screen w-screen flex flex-col bg-[#0e0f12] text-[#e6e8ec] overflow-hidden">
      <TopMenuBar />
      <TransportBar />

      {recoveryData && (
        <div className="bg-[#2a1d12] border-b border-[#f59e0b]/50 px-3 py-1.5 flex items-center justify-between text-xs">
          <span className="text-[#fbbf24]">
            Autosave recovery project found from {new Date(recoveryData.savedAt).toLocaleString()}.
          </span>
          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                setProject(JSON.parse(recoveryData.projectJson), null);
                setRecoveryData(null);
              }}
              className="daw-toolbar-btn text-[#10b981]"
            >
              Restore Session
            </button>
            <button
              onClick={() => {
                window.sonoraAPI?.project.clearRecovery();
                setRecoveryData(null);
              }}
              className="daw-toolbar-btn"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {/* Main Workspace */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        {showBrowser && (
          <>
            <div style={{ width: browserWidth }} className="shrink-0 h-full overflow-hidden">
              <SampleBrowserPanel />
            </div>
            <div
              onMouseDown={() => (draggingLeft.current = true)}
              className="w-1 bg-[#1e232d] hover:bg-[#ff6b2b] cursor-col-resize shrink-0 transition-colors"
            />
          </>
        )}

        <div className="flex-1 flex flex-col min-w-0 min-h-0 overflow-hidden">
          {/* Upper Workspace: Playlist + Optional Scopes / Sequencer / Piano Roll */}
          <div className="flex-1 flex min-h-0 overflow-hidden">
            <PlaylistView />

            {(showSequencer || showPianoRoll || showVisualizers) && (
              <div className="w-[48%] max-w-[740px] min-w-[380px] border-l border-[#252a34] flex flex-col min-h-0 overflow-hidden">
                {showSequencer && (
                  <div className="flex-1 min-h-0 overflow-hidden">
                    <ChannelRack />
                  </div>
                )}
                {showPianoRoll && (
                  <div className="flex-1 min-h-0 border-t border-[#252a34] overflow-hidden">
                    <PianoRoll />
                  </div>
                )}
                {showVisualizers && (
                  <div className="h-44 shrink-0 border-t border-[#252a34] overflow-hidden">
                    <VisualizersPanel />
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Bottom Mixer Panel */}
          {showMixer && (
            <>
              <div
                onMouseDown={() => (draggingBottom.current = true)}
                className="h-1 bg-[#1e232d] hover:bg-[#ff6b2b] cursor-row-resize shrink-0 transition-colors"
              />
              <div style={{ height: bottomPanelHeight }} className="shrink-0 overflow-hidden">
                <MixerPanel />
              </div>
            </>
          )}

          <VirtualKeyboard />
        </div>
      </div>

      <StatusBar />

      {/* Floating Windows & Modals */}
      <InstrumentRackWindow />
      <ExportModal />
      <SettingsModal />
      <TemplatesModal />
      <AiAssistantModal />
      <PluginManagerModal />
    </div>
  );
};

export default App;
