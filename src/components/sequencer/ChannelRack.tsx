import React, { useState } from 'react';
import { Plus, Copy, Wand2, ArrowRightSquare, VolumeX, Headphones, SlidersHorizontal, Save, Trash2 } from 'lucide-react';
import { useDawStore } from '@/store/useDawStore';
import { RotaryKnob } from '@/components/common/RotaryKnob';
import { FACTORY_INSTRUMENT_PRESETS } from '@shared/presets';
import { sonoraEngine } from '@/audio/AudioEngine';
import { OfflineRenderer } from '@/audio/OfflineRenderer';

export const ChannelRack: React.FC = () => {
  const {
    project,
    playheadBeat,
    isPlaying,
    playMode,
    selectPattern,
    createPattern,
    duplicateActivePattern,
    createPatternVariation,
    deleteActivePattern,
    renamePattern,
    setPatternStepCount,
    setPatternSwing,
    toggleStep,
    updateStepCell,
    addSequencerChannel,
    deleteSequencerChannel,
    updateSequencerChannel,
    setSelectedPatternChannel,
    selectedPatternChannelId,
    setOpenInstrumentTarget,
    addPatternToPlaylist,
    togglePanel,
    loadSampleLibrary,
    setStatus,
  } = useDawStore();

  const [editingStep, setEditingStep] = useState<{ channelId: string; stepIdx: number } | null>(null);
  const [savingBeat, setSavingBeat] = useState(false);

  const pattern = project.patterns.find((p) => p.id === project.activePatternId) ?? project.patterns[0];
  if (!pattern) return null;

  const handleSaveBeatMix = async () => {
    if (savingBeat) return;
    setSavingBeat(true);
    setStatus(`Rendering & saving "${pattern.name}" mix + audio...`);
    try {
      const renderer = new OfflineRenderer(sonoraEngine.getSampleDecoder());
      const sampleRate = project.sampleRate === 44100 ? 44100 : 48000;
      const { bytes, durationSec } = await renderer.renderPatternToWav(project, pattern, sampleRate);
      const patternJson = JSON.stringify(pattern, null, 2);

      if (window.sonoraAPI) {
        const chosenPath = await window.sonoraAPI.export.saveDialog({
          defaultName: pattern.name.replace(/[^\w\- ]+/g, '_') || 'Beat_Mix',
          ext: 'wav',
        });
        if (!chosenPath) {
          setStatus('Save Beat Mix cancelled');
          setSavingBeat(false);
          return;
        }
        const saved = await window.sonoraAPI.audio.saveBeatMix({
          name: pattern.name,
          wavBytes: bytes,
          patternJson,
          durationSec,
          sampleRate,
          filePath: chosenPath,
        });
        await loadSampleLibrary();
        setStatus(`Saved beat mix (${saved.patPath}) & audio WAV (${saved.wavPath})`);
      }
    } catch (err) {
      setStatus(`Failed to save beat mix: ${(err as Error).message}`);
    } finally {
      setSavingBeat(false);
    }
  };

  const activeStepIdx =
    isPlaying && playMode === 'pattern'
      ? Math.floor((playheadBeat * pattern.stepsPerBeat) % pattern.stepCount)
      : -1;

  const handleDropSampleOnRack = (e: React.DragEvent) => {
    e.preventDefault();
    const raw = e.dataTransfer.getData('application/x-sonora-sample');
    if (!raw) return;
    const { path, name } = JSON.parse(raw);
    addSequencerChannel(name.replace(/\.[^.]+$/, ''), {
      type: 'sampler',
      config: {
        samplePath: path,
        sampleName: name,
        sampleStart: 0,
        sampleEnd: 1,
        pitchSemitones: 0,
        fineTuneCents: 0,
        reverse: false,
        loop: false,
        loopStart: 0,
        loopEnd: 1,
        mode: 'oneshot',
        playbackRate: 1,
        envelope: { attack: 0.004, decay: 0.3, sustain: 0.85, release: 0.15 },
        slices: [0],
      },
    });
  };

  const editingChannel = editingStep ? pattern.channels.find((c) => c.id === editingStep.channelId) : null;
  const editingCell = editingChannel && editingStep ? editingChannel.steps[editingStep.stepIdx] : null;

  return (
    <div
      onDragOver={(e) => e.preventDefault()}
      onDrop={handleDropSampleOnRack}
      className="h-full flex flex-col bg-[#14171d] border-r border-[#252a34] overflow-hidden"
    >
      {/* Toolbar (2 compact rows so Swing & buttons never overflow screen width) */}
      <div className="bg-[#181c24] border-b border-[#252a34] px-2 py-1.5 space-y-1.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#cfd4de] whitespace-nowrap">
            Channel Rack
          </span>

          <select
            value={pattern.id}
            onChange={(e) => selectPattern(e.target.value)}
            className="bg-[#0e1015] border border-[#2a303d] rounded px-1.5 py-0.5 text-[11px] text-[#ff8c5a] font-semibold max-w-[110px]"
          >
            {project.patterns.map((pt) => (
              <option key={pt.id} value={pt.id}>{pt.name}</option>
            ))}
          </select>

          <input
            type="text"
            value={pattern.name}
            onChange={(e) => renamePattern(pattern.id, e.target.value)}
            className="w-20 bg-[#0e1015] border border-[#252a34] rounded px-1.5 py-0.5 text-[11px] text-[#e6e8ec]"
            title="Rename Pattern"
          />

          <button onClick={() => createPattern()} className="daw-toolbar-btn text-[10px]" title="New Pattern">
            <Plus className="w-3 h-3" />
          </button>
          <button onClick={duplicateActivePattern} className="daw-toolbar-btn text-[10px]" title="Duplicate Pattern">
            <Copy className="w-3 h-3" />
          </button>
          <button onClick={createPatternVariation} className="daw-toolbar-btn text-[10px] whitespace-nowrap" title="Create Pattern Variation">
            <Wand2 className="w-3 h-3 text-[#a855f7]" /> Var
          </button>
          <button
            onClick={deleteActivePattern}
            disabled={project.patterns.length <= 1}
            className="daw-toolbar-btn text-[10px] text-[#f43f5e] disabled:opacity-35"
            title="Delete Active Pattern"
          >
            <Trash2 className="w-3 h-3" />
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <select
              value={pattern.stepCount}
              onChange={(e) => setPatternStepCount(Number(e.target.value))}
              className="bg-[#0e1015] border border-[#2a303d] rounded px-1.5 py-0.5 text-[10px] text-[#cfd4de]"
              title="Step Count"
            >
              <option value={16}>16 Steps</option>
              <option value={32}>32 Steps</option>
              <option value={64}>64 Steps</option>
            </select>

            <label className="flex items-center gap-1.5 text-[10px] text-[#9aa2b1] pr-1 whitespace-nowrap">
              <span>Swing</span>
              <input
                type="range"
                min={0}
                max={0.7}
                step={0.02}
                value={pattern.swing}
                onChange={(e) => setPatternSwing(Number(e.target.value))}
                className="w-16 accent-[#ff6b2b] cursor-pointer"
              />
              <span className="text-[9px] font-mono text-[#cfd4de] w-7 tabular-nums">
                {Math.round(pattern.swing * 100)}%
              </span>
            </label>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              onClick={handleSaveBeatMix}
              disabled={savingBeat}
              className="daw-toolbar-btn text-[10px] text-[#38bdf8] whitespace-nowrap disabled:opacity-50"
              title="Save this pattern/beat mix and render its WAV audio version"
            >
              <Save className="w-3 h-3" /> {savingBeat ? 'Saving...' : 'Save Mix + WAV'}
            </button>
            <button
              draggable
              onDragStart={(e) => e.dataTransfer.setData('application/x-sonora-pattern', pattern.id)}
              onClick={() => addPatternToPlaylist(pattern.id, project.selectedTrackId || project.tracks[0].id, playheadBeat)}
              className="daw-toolbar-btn text-[10px] text-[#10b981] whitespace-nowrap"
              title="Send Pattern to Playlist at Playhead (or drag into Playlist)"
            >
              <ArrowRightSquare className="w-3 h-3" /> To Playlist
            </button>
          </div>
        </div>
      </div>

      {/* Step Cell Advanced Editor Bar (Velocity, Probability, Flam, Ratchet) */}
      {editingCell && editingStep && editingChannel && (
        <div className="h-8 bg-[#1d222d] border-b border-[#2e3545] px-2 flex items-center gap-3 text-[10px] text-[#e6e8ec]">
          <span className="font-semibold text-[#ff8c5a]">
            {editingChannel.name} • Step {editingStep.stepIdx + 1}
          </span>
          <label className="flex items-center gap-1">
            Vel: {editingCell.velocity}
            <input
              type="range"
              min={10}
              max={127}
              value={editingCell.velocity}
              onChange={(e) =>
                updateStepCell(editingStep.channelId, editingStep.stepIdx, { velocity: Number(e.target.value), active: true })
              }
              className="w-16 accent-[#ff6b2b]"
            />
          </label>
          <label className="flex items-center gap-1">
            Prob: {Math.round(editingCell.probability * 100)}%
            <input
              type="range"
              min={0.1}
              max={1}
              step={0.05}
              value={editingCell.probability}
              onChange={(e) =>
                updateStepCell(editingStep.channelId, editingStep.stepIdx, { probability: Number(e.target.value) })
              }
              className="w-14 accent-[#22d3ee]"
            />
          </label>
          <button
            onClick={() => updateStepCell(editingStep.channelId, editingStep.stepIdx, { flam: !editingCell.flam, active: true })}
            className={`daw-toolbar-btn text-[10px] ${editingCell.flam ? 'active' : ''}`}
          >
            Flam
          </button>
          <select
            value={editingCell.ratchet}
            onChange={(e) =>
              updateStepCell(editingStep.channelId, editingStep.stepIdx, { ratchet: Number(e.target.value) as 1 | 2 | 3 | 4, active: true })
            }
            className="bg-[#0e1015] border border-[#2a303d] rounded px-1 py-0.5 text-[10px]"
          >
            <option value={1}>1x</option>
            <option value={2}>2x Ratchet</option>
            <option value={3}>3x Ratchet</option>
            <option value={4}>4x Ratchet</option>
          </select>
          <button onClick={() => setEditingStep(null)} className="ml-auto text-[#9aa2b1] hover:text-white">
            Done
          </button>
        </div>
      )}

      {/* Channel Rows */}
      <div className="flex-1 overflow-auto divide-y divide-[#1e222b]">
        {pattern.channels.map((ch) => {
          const isSelected = ch.id === selectedPatternChannelId;
          return (
            <div
              key={ch.id}
              onClick={() => setSelectedPatternChannel(ch.id)}
              className={`px-2 py-1 flex items-center gap-2 ${isSelected ? 'bg-[#1b1f29]' : 'hover:bg-[#171b22]'}`}
            >
              {/* Controls */}
              <div className="flex items-center gap-1 w-52 shrink-0">
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    updateSequencerChannel(ch.id, { mute: !ch.mute });
                  }}
                  className={`p-1 rounded ${ch.mute ? 'bg-[#ef4444] text-white' : 'bg-[#20242e] text-[#9aa2b1]'}`}
                  title="Mute"
                >
                  <VolumeX className="w-3 h-3" />
                </button>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    updateSequencerChannel(ch.id, { solo: !ch.solo });
                  }}
                  className={`p-1 rounded ${ch.solo ? 'bg-[#f59e0b] text-black' : 'bg-[#20242e] text-[#9aa2b1]'}`}
                  title="Solo"
                >
                  <Headphones className="w-3 h-3" />
                </button>

                <RotaryKnob
                  label=""
                  value={ch.volume}
                  min={0}
                  max={1.4}
                  step={0.02}
                  size={22}
                  color={ch.color}
                  onChange={(v) => updateSequencerChannel(ch.id, { volume: v })}
                />
                <RotaryKnob
                  label=""
                  value={ch.pan}
                  min={-1}
                  max={1}
                  step={0.05}
                  size={22}
                  color="#22d3ee"
                  onChange={(v) => updateSequencerChannel(ch.id, { pan: v })}
                />

                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    sonoraEngine.auditionNote(ch.instrument, ch.id, ch.mixerChannelId, 60 + ch.pitch, 115);
                    setOpenInstrumentTarget({ patternId: pattern.id, channelId: ch.id });
                  }}
                  style={{ borderLeftColor: ch.color }}
                  className="flex-1 text-left px-2 py-1 rounded bg-[#111318] border border-[#282e3b] border-l-4 text-[11px] font-medium text-[#e6e8ec] truncate hover:bg-[#1d222b] cursor-pointer"
                  title="Click to audition & open Instrument Editor"
                >
                  {ch.name}
                </button>

                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedPatternChannel(ch.id);
                    if (!useDawStore.getState().showPianoRoll) togglePanel('showPianoRoll');
                  }}
                  className="p-1 rounded bg-[#1f2430] hover:bg-[#2a3142] text-[#9aa2b1] hover:text-white"
                  title="Open in Piano Roll"
                >
                  <SlidersHorizontal className="w-3 h-3" />
                </button>

                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    deleteSequencerChannel(ch.id);
                  }}
                  disabled={pattern.channels.length <= 1}
                  className="p-1 rounded bg-[#1f2430] hover:bg-[#3a1d24] text-[#656d7c] hover:text-[#f43f5e] disabled:opacity-30"
                  title="Delete Channel Rack Row"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>

              {/* Step Grid */}
              <div className="flex items-center gap-1 flex-nowrap">
                {ch.steps.slice(0, pattern.stepCount).map((cell, idx) => {
                  const beatGroup = Math.floor(idx / 4) % 2 === 0;
                  const isPlayhead = idx === activeStepIdx;
                  return (
                    <button
                      key={idx}
                      onClick={(e) => {
                        e.stopPropagation();
                        if (e.shiftKey) {
                          setEditingStep({ channelId: ch.id, stepIdx: idx });
                        } else {
                          toggleStep(ch.id, idx);
                          if (!cell.active) {
                            sonoraEngine.auditionNote(ch.instrument, ch.id, ch.mixerChannelId, 60 + ch.pitch + cell.pitchOffset, cell.velocity);
                          }
                        }
                      }}
                      onContextMenu={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        setEditingStep({ channelId: ch.id, stepIdx: idx });
                      }}
                      style={{
                        backgroundColor: cell.active
                          ? ch.color
                          : beatGroup
                            ? '#242935'
                            : '#1b1f28',
                        opacity: cell.active ? Math.max(0.45, cell.velocity / 127) : 1,
                      }}
                      className={`w-5 h-6 rounded-sm border transition-transform cursor-pointer relative ${
                        isPlayhead ? 'ring-2 ring-white scale-105' : 'border-[#313847]'
                      }`}
                      title={`Step ${idx + 1} (Right-click / Shift-click for velocity, prob, flam, ratchet)`}
                    >
                      {cell.ratchet > 1 && cell.active && (
                        <span className="absolute bottom-0 right-0.5 text-[8px] font-bold text-black">{cell.ratchet}</span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {/* Add Instrument Channel Bar */}
      <div className="h-8 bg-[#12141a] border-t border-[#242933] px-2 flex items-center gap-1.5 text-[10px]">
        <span className="text-[#656d7c]">Add Channel:</span>
        <button
          onClick={() => addSequencerChannel('808 Sub', FACTORY_INSTRUMENT_PRESETS[2].instrument, 'ch-2')}
          className="daw-toolbar-btn text-[10px]"
        >
          + 808 Bass
        </button>
        <button
          onClick={() => addSequencerChannel('Phonk Cowbell', FACTORY_INSTRUMENT_PRESETS[0].instrument, 'ch-3')}
          className="daw-toolbar-btn text-[10px]"
        >
          + Cowbell
        </button>
        <button
          onClick={() => addSequencerChannel('Poly Synth', FACTORY_INSTRUMENT_PRESETS[5].instrument, 'ch-4')}
          className="daw-toolbar-btn text-[10px]"
        >
          + Synth
        </button>
        <button
          onClick={() =>
            addSequencerChannel(
              'Drum Synth',
              { type: 'drumsynth', config: { drumType: 'perc', pitch: 380, decay: 0.2, tone: 0.6, punch: 0.7, noiseMix: 0.2, drive: 0.2 } },
              'ch-1'
            )
          }
          className="daw-toolbar-btn text-[10px]"
        >
          + Drum
        </button>
      </div>
    </div>
  );
};
