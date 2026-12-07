import React, { useRef } from 'react';
import {
  Play,
  Pause,
  Square,
  Circle,
  Repeat,
  Volume2,
  ZoomIn,
  ZoomOut,
  Magnet,
  Scissors,
  Copy,
  Trash2,
} from 'lucide-react';
import { useDawStore } from '@/store/useDawStore';
import { formatBarBeatTick } from '@/utils/musicTheory';
import { MeterBar } from '@/components/common/MeterBar';

export const TransportBar: React.FC = () => {
  const {
    project,
    isPlaying,
    playMode,
    playheadBeat,
    isRecording,
    metronomeEnabled,
    snapBeats,
    zoomX,
    meters,
    selectedClipIds,
    togglePlay,
    stopPlayback,
    setBpm,
    setTimeSignature,
    toggleLoop,
    toggleMetronome,
    setSnapBeats,
    setZoomX,
    toggleRecording,
    splitClipAtPlayhead,
    duplicateSelectedClips,
    deleteSelectedClips,
  } = useDawStore();

  const tapTimes = useRef<number[]>([]);

  const handleTapTempo = () => {
    const now = performance.now();
    const recent = tapTimes.current.filter((t) => now - t < 2500);
    recent.push(now);
    tapTimes.current = recent;
    if (recent.length >= 2) {
      let sum = 0;
      for (let i = 1; i < recent.length; i++) sum += recent[i] - recent[i - 1];
      const avgMs = sum / (recent.length - 1);
      const bpm = Math.round((60000 / avgMs) * 10) / 10;
      if (bpm >= 30 && bpm <= 300) setBpm(bpm);
    }
  };

  return (
    <div className="h-12 bg-[#161920] border-b border-[#262c37] px-3 flex items-center justify-between gap-3">
      {/* Left: Transport Controls */}
      <div className="flex items-center gap-2">
        <div className="flex items-center bg-[#0f1116] border border-[#282e3b] rounded p-0.5 gap-0.5">
          <button
            onClick={() => togglePlay('song')}
            className={`px-2.5 py-1 rounded text-xs font-semibold flex items-center gap-1 cursor-pointer ${
              isPlaying && playMode === 'song'
                ? 'bg-[#10b981] text-[#08130e]'
                : 'text-[#cfd4de] hover:bg-[#1f242f]'
            }`}
            title="Play/Pause Song Arrangement (Space)"
          >
            {isPlaying && playMode === 'song' ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            SONG
          </button>
          <button
            onClick={() => togglePlay('pattern')}
            className={`px-2.5 py-1 rounded text-xs font-semibold flex items-center gap-1 cursor-pointer ${
              isPlaying && playMode === 'pattern'
                ? 'bg-[#ff6b2b] text-white'
                : 'text-[#cfd4de] hover:bg-[#1f242f]'
            }`}
            title="Play/Pause Active Pattern"
          >
            {isPlaying && playMode === 'pattern' ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            PAT
          </button>
          <button
            onClick={stopPlayback}
            className="px-2 py-1 rounded text-[#cfd4de] hover:bg-[#1f242f] cursor-pointer"
            title="Stop & Reset Playhead (Enter)"
          >
            <Square className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={toggleRecording}
            className={`px-2 py-1 rounded flex items-center gap-1 cursor-pointer ${
              isRecording ? 'bg-[#ef4444] text-white animate-pulse' : 'text-[#ef4444] hover:bg-[#1f242f]'
            }`}
            title="Record Audio Input (R)"
          >
            <Circle className="w-3.5 h-3.5 fill-current" />
          </button>
        </div>

        {/* LCD Position & BPM */}
        <div className="flex items-center bg-[#0b0d11] border border-[#272e3b] rounded px-3 py-1 gap-4">
          <div>
            <div className="text-[9px] uppercase tracking-wider text-[#656d7c]">Position</div>
            <div className="text-sm font-mono font-bold text-[#22d3ee] tabular-nums">
              {formatBarBeatTick(playheadBeat, project.timeSignature.numerator)}
            </div>
          </div>

          <div className="h-6 w-[1px] bg-[#232834]" />

          <div className="flex items-center gap-1.5">
            <div>
              <div className="text-[9px] uppercase tracking-wider text-[#656d7c]">Tempo</div>
              <input
                type="number"
                min={30}
                max={300}
                step={0.5}
                value={project.bpm}
                onChange={(e) => setBpm(Number(e.target.value) || 120)}
                className="w-16 bg-transparent text-sm font-mono font-bold text-[#ff8c5a] focus:outline-none tabular-nums"
              />
            </div>
            <button onClick={handleTapTempo} className="daw-toolbar-btn text-[10px] px-1.5 py-0.5" title="Tap Tempo">
              TAP
            </button>
          </div>

          <div className="h-6 w-[1px] bg-[#232834]" />

          <div>
            <div className="text-[9px] uppercase tracking-wider text-[#656d7c]">Meter</div>
            <div className="flex items-center gap-0.5 text-xs font-mono font-bold text-[#e6e8ec]">
              <select
                value={project.timeSignature.numerator}
                onChange={(e) => setTimeSignature(Number(e.target.value), project.timeSignature.denominator)}
                className="bg-transparent focus:outline-none cursor-pointer"
              >
                {[2, 3, 4, 5, 6, 7].map((n) => (
                  <option key={n} value={n} className="bg-[#15171c]">{n}</option>
                ))}
              </select>
              <span>/</span>
              <select
                value={project.timeSignature.denominator}
                onChange={(e) => setTimeSignature(project.timeSignature.numerator, Number(e.target.value))}
                className="bg-transparent focus:outline-none cursor-pointer"
              >
                {[4, 8].map((d) => (
                  <option key={d} value={d} className="bg-[#15171c]">{d}</option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Loop & Metronome */}
        <button
          onClick={toggleLoop}
          className={`daw-toolbar-btn ${project.loopEnabled ? 'active' : ''}`}
          title="Toggle Loop Playback (L)"
        >
          <Repeat className="w-3.5 h-3.5" /> Loop
        </button>
        <button
          onClick={toggleMetronome}
          className={`daw-toolbar-btn ${metronomeEnabled ? 'active' : ''}`}
          title="Toggle Metronome (M)"
        >
          <Volume2 className="w-3.5 h-3.5" /> Click
        </button>
      </div>

      {/* Right: Editing Tools, Snap, Zoom, Master Meter */}
      <div className="flex items-center gap-2">
        <div className="flex items-center gap-1 border-r border-[#262c37] pr-2">
          <button
            onClick={() => splitClipAtPlayhead()}
            disabled={!selectedClipIds.length}
            className="daw-toolbar-btn disabled:opacity-40"
            title="Split Selected Clip at Playhead (B)"
          >
            <Scissors className="w-3.5 h-3.5" /> Split
          </button>
          <button
            onClick={duplicateSelectedClips}
            disabled={!selectedClipIds.length}
            className="daw-toolbar-btn disabled:opacity-40"
            title="Duplicate Selected Clips (Ctrl+D)"
          >
            <Copy className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={deleteSelectedClips}
            disabled={!selectedClipIds.length}
            className="daw-toolbar-btn disabled:opacity-40 text-[#f43f5e]"
            title="Delete Selected Clips (Delete)"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="flex items-center gap-1">
          <Magnet className="w-3.5 h-3.5 text-[#9aa2b1]" />
          <select
            value={snapBeats}
            onChange={(e) => setSnapBeats(Number(e.target.value))}
            className="bg-[#1d2028] border border-[#2b303c] rounded px-1.5 py-1 text-[11px] text-[#e6e8ec]"
            title="Grid Snap Resolution"
          >
            <option value={0}>Snap: Off</option>
            <option value={0.25}>1/16 Beat</option>
            <option value={0.5}>1/8 Beat</option>
            <option value={1}>1/4 Beat</option>
            <option value={4}>1 Bar</option>
          </select>
        </div>

        <div className="flex items-center gap-1">
          <button onClick={() => setZoomX(zoomX - 10)} className="daw-toolbar-btn" title="Zoom Out (-)">
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <button onClick={() => setZoomX(zoomX + 10)} className="daw-toolbar-btn" title="Zoom In (+)">
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="flex items-center gap-1.5 pl-1">
          <span className="text-[10px] text-[#656d7c] uppercase">Out</span>
          <MeterBar levels={meters.master} height={30} width={14} />
        </div>
      </div>
    </div>
  );
};
