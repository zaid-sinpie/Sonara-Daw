import React, { useState } from 'react';
import { Trash2, Wand2, Download } from 'lucide-react';
import { useDawStore } from '@/store/useDawStore';
import { CHORD_PRESETS, NOTE_NAMES, SCALE_INTERVALS, isNoteInScale, midiToNoteName } from '@/utils/musicTheory';
import type { MidiNote, ScaleType } from '@shared/types';
import { sonoraEngine } from '@/audio/AudioEngine';
import { exportMidiFile } from '@/audio/dsp/MidiParser';

const MIN_MIDI = 36; // C2
const MAX_MIDI = 84; // C6
const ROW_HEIGHT = 16;

export const PianoRoll: React.FC = () => {
  const {
    project,
    selectedPatternChannelId,
    setSelectedPatternChannel,
    pianoRollScaleRoot,
    pianoRollScale,
    setPianoRollScale,
    addMidiNote,
    updateMidiNote,
    deleteMidiNotes,
    quantizePianoRoll,
    selectedNoteIds,
    setSelectedNoteIds,
    snapBeats,
    setStatus,
  } = useDawStore();

  const [chordStamp, setChordStamp] = useState<string>('Single');
  const [beatWidth, setBeatWidth] = useState(64);
  const totalBeats = 16;

  const pattern = project.patterns.find((p) => p.id === project.activePatternId) ?? project.patterns[0];
  if (!pattern) return null;

  const channel = pattern.channels.find((c) => c.id === selectedPatternChannelId) ?? pattern.channels[0];
  const notes = pattern.notes[channel?.id] ?? [];

  const rows = Array.from({ length: MAX_MIDI - MIN_MIDI + 1 }, (_, i) => MAX_MIDI - i);
  const snap = (b: number) => (snapBeats > 0 ? Math.round(b / snapBeats) * snapBeats : b);

  const handleGridClick = (e: React.MouseEvent, pitch: number) => {
    if (!channel) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const beat = Math.max(0, snap((e.clientX - rect.left) / beatWidth));

    if (chordStamp === 'Single') {
      addMidiNote({
        pitch,
        startBeat: beat,
        durationBeats: Math.max(0.25, snapBeats || 0.5),
        velocity: 108,
      });
      sonoraEngine.auditionNote(channel.instrument, channel.id, channel.mixerChannelId, pitch + channel.pitch, 108, 0.3);
    } else {
      const intervals = CHORD_PRESETS[chordStamp] ?? [0];
      for (const iv of intervals) {
        addMidiNote({
          pitch: pitch + iv,
          startBeat: beat,
          durationBeats: Math.max(0.5, snapBeats || 1),
          velocity: 102,
        });
        sonoraEngine.auditionNote(channel.instrument, channel.id, channel.mixerChannelId, pitch + iv + channel.pitch, 102, 0.4);
      }
    }
  };

  const handleNoteDrag = (e: React.MouseEvent, note: MidiNote, mode: 'move' | 'resize') => {
    e.stopPropagation();
    setSelectedNoteIds([note.id]);
    const startX = e.clientX;
    const startY = e.clientY;
    const origStart = note.startBeat;
    const origPitch = note.pitch;
    const origDur = note.durationBeats;

    const onMove = (ev: MouseEvent) => {
      const dBeat = (ev.clientX - startX) / beatWidth;
      if (mode === 'move') {
        const dPitch = -Math.round((ev.clientY - startY) / ROW_HEIGHT);
        updateMidiNote(note.id, {
          startBeat: Math.max(0, snap(origStart + dBeat)),
          pitch: Math.max(MIN_MIDI, Math.min(MAX_MIDI, origPitch + dPitch)),
        });
      } else {
        updateMidiNote(note.id, {
          durationBeats: Math.max(0.125, snap(origDur + dBeat)),
        });
      }
    };

    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };

    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  const handleExportMidi = async () => {
    if (!window.sonoraAPI) return;
    const path = await window.sonoraAPI.export.saveDialog({
      defaultName: `${pattern.name}_${channel?.name ?? 'notes'}`,
      ext: 'mid',
    });
    if (!path) return;
    const bytes = exportMidiFile(notes, project.bpm);
    await window.sonoraAPI.export.writeBytes({ filePath: path, bytes });
    setStatus(`Exported MIDI to ${path}`);
  };

  return (
    <div className="h-full flex flex-col bg-[#121419] border-r border-[#252a34] overflow-hidden">
      {/* Toolbar */}
      <div className="h-9 bg-[#181c24] border-b border-[#252a34] px-2 flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2">
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#cfd4de]">Piano Roll</span>

          <select
            value={channel?.id ?? ''}
            onChange={(e) => setSelectedPatternChannel(e.target.value)}
            className="bg-[#0e1015] border border-[#2a303d] rounded px-1.5 py-0.5 text-[11px] text-[#ff8c5a]"
          >
            {pattern.channels.map((ch) => (
              <option key={ch.id} value={ch.id}>{ch.name}</option>
            ))}
          </select>

          <select
            value={pianoRollScaleRoot}
            onChange={(e) => setPianoRollScale(Number(e.target.value), pianoRollScale)}
            className="bg-[#0e1015] border border-[#2a303d] rounded px-1 py-0.5 text-[10px] text-[#cfd4de]"
            title="Scale Root Note"
          >
            {NOTE_NAMES.map((n, idx) => (
              <option key={n} value={idx}>{n}</option>
            ))}
          </select>

          <select
            value={pianoRollScale}
            onChange={(e) => setPianoRollScale(pianoRollScaleRoot, e.target.value as ScaleType)}
            className="bg-[#0e1015] border border-[#2a303d] rounded px-1 py-0.5 text-[10px] text-[#22d3ee]"
            title="Scale Highlighting"
          >
            {Object.keys(SCALE_INTERVALS).map((sc) => (
              <option key={sc} value={sc}>{sc}</option>
            ))}
          </select>

          <select
            value={chordStamp}
            onChange={(e) => setChordStamp(e.target.value)}
            className="bg-[#0e1015] border border-[#2a303d] rounded px-1 py-0.5 text-[10px] text-[#a855f7]"
            title="Chord Stamp Tool"
          >
            <option value="Single">Single Note</option>
            {Object.keys(CHORD_PRESETS).map((chName) => (
              <option key={chName} value={chName}>{chName}</option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            onClick={() => quantizePianoRoll(snapBeats || 0.25, 1)}
            className="daw-toolbar-btn text-[10px]"
            title="Quantize Notes to Grid"
          >
            <Wand2 className="w-3 h-3 text-[#22d3ee]" /> Quantize
          </button>
          <button
            onClick={() => {
              if (selectedNoteIds.length) deleteMidiNotes(selectedNoteIds);
            }}
            disabled={!selectedNoteIds.length}
            className="daw-toolbar-btn text-[10px] text-[#f43f5e] disabled:opacity-35"
          >
            <Trash2 className="w-3 h-3" />
          </button>
          <button onClick={handleExportMidi} className="daw-toolbar-btn text-[10px]" title="Export Track MIDI (.mid)">
            <Download className="w-3 h-3" /> .MID
          </button>
          <input
            type="range"
            min={32}
            max={120}
            value={beatWidth}
            onChange={(e) => setBeatWidth(Number(e.target.value))}
            className="w-16 accent-[#ff6b2b]"
            title="Horizontal Zoom"
          />
        </div>
      </div>

      {/* Piano Grid + Velocity Lane */}
      <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
        <div className="flex-1 flex overflow-auto">
          {/* Left Piano Keys */}
          <div className="w-14 shrink-0 bg-[#0d0f13] border-r border-[#252a34] sticky left-0 z-10">
            {rows.map((midi) => {
              const name = midiToNoteName(midi);
              const isSharp = name.includes('#');
              const inScale = isNoteInScale(midi, pianoRollScaleRoot, pianoRollScale);
              return (
                <button
                  key={midi}
                  onClick={() =>
                    channel &&
                    sonoraEngine.auditionNote(channel.instrument, channel.id, channel.mixerChannelId, midi + channel.pitch, 110, 0.35)
                  }
                  style={{ height: ROW_HEIGHT }}
                  className={`w-full px-1 flex items-center justify-between text-[9px] border-b border-[#1c202a] cursor-pointer ${
                    isSharp ? 'bg-[#171a22] text-[#9aa2b1]' : 'bg-[#262b36] text-[#e6e8ec]'
                  } hover:bg-[#ff6b2b] hover:text-white`}
                >
                  <span>{midi % 12 === 0 || inScale ? name : ''}</span>
                  {inScale && <span className="w-1 h-1 rounded-full bg-[#22d3ee]" />}
                </button>
              );
            })}
          </div>

          {/* Note Grid */}
          <div className="relative flex-1" style={{ width: totalBeats * beatWidth }}>
            {rows.map((midi) => {
              const inScale = isNoteInScale(midi, pianoRollScaleRoot, pianoRollScale);
              return (
                <div
                  key={midi}
                  onClick={(e) => handleGridClick(e, midi)}
                  style={{
                    height: ROW_HEIGHT,
                    backgroundImage: `repeating-linear-gradient(to right, #262c38 0, #262c38 1px, transparent 1px, transparent ${beatWidth}px)`,
                  }}
                  className={`border-b border-[#1a1e27] ${inScale ? 'bg-[#151821]' : 'bg-[#0e1015]'}`}
                />
              );
            })}

            {/* Rendered Notes */}
            {notes.map((n) => {
              if (n.pitch < MIN_MIDI || n.pitch > MAX_MIDI) return null;
              const top = (MAX_MIDI - n.pitch) * ROW_HEIGHT;
              const left = n.startBeat * beatWidth;
              const width = Math.max(10, n.durationBeats * beatWidth);
              const isSelected = selectedNoteIds.includes(n.id);
              return (
                <div
                  key={n.id}
                  onMouseDown={(e) => handleNoteDrag(e, n, 'move')}
                  onContextMenu={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    deleteMidiNotes([n.id]);
                  }}
                  style={{
                    top: top + 1,
                    left,
                    width,
                    height: ROW_HEIGHT - 2,
                    backgroundColor: channel?.color ?? '#ff6b2b',
                    opacity: Math.max(0.45, n.velocity / 127),
                  }}
                  className={`absolute rounded-xs border text-[9px] font-semibold text-black px-1 flex items-center justify-between cursor-grab select-none ${
                    isSelected ? 'border-white ring-1 ring-white z-10' : 'border-black/40'
                  }`}
                >
                  <span className="truncate">{midiToNoteName(n.pitch)}</span>
                  <div
                    onMouseDown={(e) => handleNoteDrag(e, n, 'resize')}
                    className="w-1.5 h-full cursor-ew-resize bg-black/20 hover:bg-white/60"
                  />
                </div>
              );
            })}
          </div>
        </div>

        {/* Velocity Lane */}
        <div className="h-14 bg-[#0d0f13] border-t border-[#252a34] flex overflow-x-auto">
          <div className="w-14 shrink-0 border-r border-[#252a34] flex items-center justify-center text-[9px] text-[#656d7c] uppercase">
            Vel
          </div>
          <div className="relative flex-1" style={{ width: totalBeats * beatWidth }}>
            {notes.map((n) => {
              const pct = (n.velocity / 127) * 100;
              return (
                <div
                  key={n.id}
                  onMouseDown={(e) => {
                    const rect = e.currentTarget.parentElement!.getBoundingClientRect();
                    const vel = Math.round(Math.max(10, Math.min(127, ((rect.bottom - e.clientY) / rect.height) * 127)));
                    updateMidiNote(n.id, { velocity: vel });
                  }}
                  style={{ left: n.startBeat * beatWidth, height: `${pct}%`, backgroundColor: channel?.color ?? '#ff6b2b' }}
                  className="absolute bottom-0 w-2 rounded-t-xs cursor-ns-resize opacity-85 hover:opacity-100"
                  title={`${midiToNoteName(n.pitch)} Velocity: ${n.velocity}`}
                />
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
