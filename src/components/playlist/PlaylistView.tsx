import React, { useEffect, useRef, useState } from 'react';
import {
  Plus,
  VolumeX,
  Headphones,
  Mic,
  ArrowUp,
  ArrowDown,
  Trash2,
  Sliders,
} from 'lucide-react';
import { useDawStore } from '@/store/useDawStore';
import { sonoraEngine } from '@/audio/AudioEngine';
import { extractWaveformPeaks } from '@/utils/audioUtils';
import type { PlaylistClip } from '@shared/types';

export const PlaylistView: React.FC = () => {
  const {
    project,
    playheadBeat,
    snapBeats,
    zoomX,
    selectedClipIds,
    seekBeat,
    addTrack,
    deleteTrack,
    moveTrack,
    toggleTrackFlag,
    mutateProject,
    addClip,
    updateClip,
    setSelectedClips,
    setLoopRegion,
    upsertAutomationPoint,
    createAutomationClip,
    setStatus,
  } = useDawStore();

  const timelineRef = useRef<HTMLDivElement>(null);
  const [waveformCache, setWaveformCache] = useState<Record<string, number[]>>({});
  const totalBars = 32;
  const beatsPerBar = project.timeSignature.numerator;
  const totalBeats = totalBars * beatsPerBar;
  const timelineWidth = totalBeats * zoomX;

  // Decode & cache waveform peaks for visible audio clips
  useEffect(() => {
    const loadPeaks = async () => {
      for (const clip of project.clips) {
        if (clip.type === 'audio' && clip.samplePath && !waveformCache[clip.samplePath]) {
          const buf = await sonoraEngine.ensureSampleLoaded(clip.samplePath);
          if (buf) {
            const peaks = extractWaveformPeaks(buf, 96);
            setWaveformCache((prev) => ({ ...prev, [clip.samplePath!]: peaks }));
          }
        }
      }
    };
    loadPeaks();
  }, [project.clips]);

  const snap = (b: number) => (snapBeats > 0 ? Math.round(b / snapBeats) * snapBeats : b);

  const handleTimelineDrop = async (e: React.DragEvent, trackId: string) => {
    e.preventDefault();
    const rect = timelineRef.current?.getBoundingClientRect();
    if (!rect) return;
    const x = e.clientX - rect.left + (timelineRef.current?.scrollLeft ?? 0);
    const beat = Math.max(0, snap(x / zoomX));

    const samplePayload = e.dataTransfer.getData('application/x-sonora-sample');
    if (samplePayload) {
      const { path, name } = JSON.parse(samplePayload);
      const buf = await sonoraEngine.ensureSampleLoaded(path);
      const durBeats = buf ? Math.max(1, Math.round(((buf.duration * project.bpm) / 60) * 4) / 4) : 4;
      addClip({
        trackId,
        type: 'audio',
        name: name.replace(/\.[^.]+$/, ''),
        color: '#06b6d4',
        startBeat: beat,
        durationBeats: durBeats,
        offsetBeats: 0,
        samplePath: path,
        gain: 1,
      });
      setStatus(`Dropped ${name} at beat ${beat}`);
      return;
    }

    const patternId = e.dataTransfer.getData('application/x-sonora-pattern');
    if (patternId) {
      const pat = project.patterns.find((p) => p.id === patternId);
      if (pat) {
        addClip({
          trackId,
          type: 'pattern',
          name: pat.name,
          color: pat.color,
          startBeat: beat,
          durationBeats: pat.stepCount / pat.stepsPerBeat,
          offsetBeats: 0,
          patternId: pat.id,
        });
      }
    }
  };

  const handleClipDrag = (e: React.MouseEvent, clip: PlaylistClip, mode: 'move' | 'resize') => {
    e.stopPropagation();
    setSelectedClips([clip.id]);
    const startX = e.clientX;
    const origStart = clip.startBeat;
    const origDur = clip.durationBeats;

    const onMove = (ev: MouseEvent) => {
      const deltaBeats = (ev.clientX - startX) / zoomX;
      if (mode === 'move') {
        updateClip(clip.id, { startBeat: Math.max(0, snap(origStart + deltaBeats)) }, false);
      } else {
        updateClip(clip.id, { durationBeats: Math.max(0.25, snap(origDur + deltaBeats)) }, false);
      }
    };

    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };

    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  const selectedClip = project.clips.find((c) => c.id === selectedClipIds[0]);

  return (
    <section className="flex-1 flex flex-col bg-[#121419] min-w-0 overflow-hidden">
      {/* Playlist Header Bar */}
      <div className="min-h-8 bg-[#171a21] border-b border-[#252a34] px-2 py-1 flex flex-wrap items-center justify-between gap-1.5">
        <div className="flex flex-wrap items-center gap-1.5 min-w-0">
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#cfd4de] mr-1 whitespace-nowrap">
            Playlist / Arrangement
          </span>
          <button onClick={() => addTrack('instrument')} className="daw-toolbar-btn text-[10px] whitespace-nowrap shrink-0">
            <Plus className="w-3 h-3 text-[#ff6b2b] shrink-0" /> Inst Track
          </button>
          <button onClick={() => addTrack('audio')} className="daw-toolbar-btn text-[10px] whitespace-nowrap shrink-0">
            <Plus className="w-3 h-3 text-[#22d3ee] shrink-0" /> Audio Track
          </button>
          <button onClick={() => addTrack('group')} className="daw-toolbar-btn text-[10px] whitespace-nowrap shrink-0">
            <Plus className="w-3 h-3 text-[#a855f7] shrink-0" /> Group
          </button>
          <button
            onClick={() =>
              createAutomationClip(
                { kind: 'mixer-volume', targetId: 'master', paramName: 'Master Volume', min: 0, max: 1.5 },
                undefined,
                playheadBeat,
                8
              )
            }
            className="daw-toolbar-btn text-[10px] whitespace-nowrap shrink-0"
            title="Add Master Volume Automation Clip"
          >
            <Sliders className="w-3 h-3 text-[#10b981] shrink-0" /> + Automation
          </button>
        </div>
      </div>

      {/* Selected Clip Quick Inspector */}
      {selectedClip && (
        <div className="bg-[#13161d] border-b border-[#252a34] px-2 py-1 flex flex-wrap items-center gap-2 text-[10px] text-[#cfd4de]">
          <span className="font-semibold text-[#ff8c5a] truncate max-w-[140px]">Clip: {selectedClip.name}</span>
          <span className="text-[9px] uppercase px-1 py-0.5 rounded bg-[#1d222d] text-[#9aa2b1]">{selectedClip.type}</span>
          {selectedClip.type === 'audio' && (
            <>
              <label className="flex items-center gap-1 whitespace-nowrap">
                Gain
                <input
                  type="range"
                  min={0}
                  max={2}
                  step={0.05}
                  value={selectedClip.gain ?? 1}
                  onChange={(e) => updateClip(selectedClip.id, { gain: Number(e.target.value) })}
                  className="w-14 accent-[#ff6b2b]"
                />
              </label>
              <label className="flex items-center gap-1 whitespace-nowrap">
                Pitch
                <input
                  type="number"
                  min={-24}
                  max={24}
                  value={selectedClip.pitchSemitones ?? 0}
                  onChange={(e) => updateClip(selectedClip.id, { pitchSemitones: Number(e.target.value) })}
                  className="w-10 bg-[#0d0f13] border border-[#2a303c] rounded px-1"
                />
              </label>
              <label className="flex items-center gap-1 whitespace-nowrap">
                FadeIn
                <input
                  type="number"
                  min={0}
                  max={8}
                  step={0.25}
                  value={selectedClip.fadeInBeats ?? 0}
                  onChange={(e) => updateClip(selectedClip.id, { fadeInBeats: Number(e.target.value) })}
                  className="w-10 bg-[#0d0f13] border border-[#2a303c] rounded px-1"
                />
              </label>
              <label className="flex items-center gap-1 whitespace-nowrap">
                FadeOut
                <input
                  type="number"
                  min={0}
                  max={8}
                  step={0.25}
                  value={selectedClip.fadeOutBeats ?? 0}
                  onChange={(e) => updateClip(selectedClip.id, { fadeOutBeats: Number(e.target.value) })}
                  className="w-10 bg-[#0d0f13] border border-[#2a303c] rounded px-1"
                />
              </label>
              <button
                onClick={() => updateClip(selectedClip.id, { reverse: !selectedClip.reverse })}
                className={`daw-toolbar-btn text-[10px] ${selectedClip.reverse ? 'active' : ''}`}
              >
                Rev
              </button>
            </>
          )}
        </div>
      )}

      {/* Main Split: Track Headers + Scrollable Timeline */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        {/* Track Headers */}
        <div className="w-48 shrink-0 bg-[#15181f] border-r border-[#252a34] overflow-y-auto">
          <div className="h-7 border-b border-[#252a34] px-2 flex items-center justify-between text-[10px] text-[#656d7c]">
            <span>TRACKS</span>
            <span>M / S / ARM</span>
          </div>
          {project.tracks.map((trk, idx) => (
            <div
              key={trk.id}
              style={{ height: trk.height }}
              className="border-b border-[#20242e] px-2 py-1 flex flex-col justify-between hover:bg-[#1b1f28]"
            >
              <div className="flex items-center justify-between gap-1">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: trk.color }} />
                  <input
                    value={trk.name}
                    onChange={(e) =>
                      mutateProject((p) => {
                        const found = p.tracks.find((t) => t.id === trk.id);
                        if (found) found.name = e.target.value;
                      }, false)
                    }
                    className="bg-transparent text-[11px] font-medium text-[#e6e8ec] truncate w-28 focus:outline-none"
                  />
                </div>
                <div className="flex items-center gap-0.5">
                  <button onClick={() => moveTrack(trk.id, -1)} disabled={idx === 0} className="p-0.5 text-[#656d7c] hover:text-white disabled:opacity-25">
                    <ArrowUp className="w-3 h-3" />
                  </button>
                  <button onClick={() => moveTrack(trk.id, 1)} disabled={idx === project.tracks.length - 1} className="p-0.5 text-[#656d7c] hover:text-white disabled:opacity-25">
                    <ArrowDown className="w-3 h-3" />
                  </button>
                  <button onClick={() => deleteTrack(trk.id)} className="p-0.5 text-[#656d7c] hover:text-[#f43f5e]">
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between gap-1">
                <select
                  value={trk.mixerChannelId}
                  onChange={(e) =>
                    mutateProject((p) => {
                      const found = p.tracks.find((t) => t.id === trk.id);
                      if (found) found.mixerChannelId = e.target.value;
                    })
                  }
                  className="bg-[#0e1015] border border-[#262b36] rounded text-[9px] text-[#9aa2b1] px-1 py-0.5 max-w-[92px]"
                  title="Route track to Mixer Channel"
                >
                  {project.mixerChannels.map((mc) => (
                    <option key={mc.id} value={mc.id}>
                      {mc.index === 0 ? 'Master' : `${mc.index}. ${mc.name}`}
                    </option>
                  ))}
                </select>

                <div className="flex items-center gap-1">
                  <button
                    onClick={() => toggleTrackFlag(trk.id, 'mute')}
                    className={`p-1 rounded text-[10px] ${trk.mute ? 'bg-[#ef4444] text-white' : 'bg-[#20242e] text-[#9aa2b1]'}`}
                    title="Mute Track"
                  >
                    <VolumeX className="w-3 h-3" />
                  </button>
                  <button
                    onClick={() => toggleTrackFlag(trk.id, 'solo')}
                    className={`p-1 rounded text-[10px] ${trk.solo ? 'bg-[#f59e0b] text-black' : 'bg-[#20242e] text-[#9aa2b1]'}`}
                    title="Solo Track"
                  >
                    <Headphones className="w-3 h-3" />
                  </button>
                  <button
                    onClick={() => toggleTrackFlag(trk.id, 'recordArm')}
                    className={`p-1 rounded text-[10px] ${trk.recordArm ? 'bg-[#f43f5e] text-white' : 'bg-[#20242e] text-[#9aa2b1]'}`}
                    title="Record Arm"
                  >
                    <Mic className="w-3 h-3" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Scrollable Arrangement Timeline */}
        <div ref={timelineRef} className="flex-1 overflow-auto relative bg-[#0f1116]">
          <div style={{ width: timelineWidth }} className="relative min-h-full">
            {/* Bar & Beat Ruler */}
            <div
              onMouseDown={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                const beat = Math.max(0, snap((e.clientX - rect.left) / zoomX));
                if (e.shiftKey) {
                  setLoopRegion(project.loopStartBeat, Math.max(project.loopStartBeat + 1, beat));
                } else {
                  seekBeat(beat);
                }
              }}
              className="h-7 bg-[#151820] border-b border-[#252a34] relative cursor-pointer sticky top-0 z-20"
            >
              {/* Loop Region Bar */}
              {project.loopEnabled && (
                <div
                  className="absolute top-0 bottom-0 bg-[#ff6b2b]/20 border-x-2 border-[#ff6b2b]"
                  style={{
                    left: project.loopStartBeat * zoomX,
                    width: Math.max(8, (project.loopEndBeat - project.loopStartBeat) * zoomX),
                  }}
                />
              )}

              {Array.from({ length: totalBars }, (_, barIdx) => {
                const left = barIdx * beatsPerBar * zoomX;
                return (
                  <div
                    key={barIdx}
                    style={{ left, width: beatsPerBar * zoomX }}
                    className="absolute top-0 bottom-0 border-l border-[#343b4a] pl-1 text-[10px] font-mono text-[#9aa2b1] flex items-center"
                  >
                    {barIdx + 1}
                  </div>
                );
              })}
            </div>

            {/* Track Lanes */}
            {project.tracks.map((trk) => {
              const trackClips = project.clips.filter((c) => c.trackId === trk.id);
              return (
                <div
                  key={trk.id}
                  style={{ height: trk.height }}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => handleTimelineDrop(e, trk.id)}
                  onDoubleClick={(e) => {
                    const rect = e.currentTarget.getBoundingClientRect();
                    const beat = Math.max(0, snap((e.clientX - rect.left) / zoomX));
                    const pat = project.patterns.find((p) => p.id === project.activePatternId);
                    if (pat) {
                      addClip({
                        trackId: trk.id,
                        type: 'pattern',
                        name: pat.name,
                        color: pat.color,
                        startBeat: beat,
                        durationBeats: pat.stepCount / pat.stepsPerBeat,
                        offsetBeats: 0,
                        patternId: pat.id,
                      });
                    }
                  }}
                  className="relative border-b border-[#1d212b]"
                >
                  {/* Grid Lines */}
                  <div
                    className="absolute inset-0 pointer-events-none opacity-35"
                    style={{
                      backgroundImage: `repeating-linear-gradient(to right, #2a303d 0, #2a303d 1px, transparent 1px, transparent ${zoomX}px)`,
                    }}
                  />

                  {/* Clips */}
                  {trackClips.map((clip) => {
                    const isSelected = selectedClipIds.includes(clip.id);
                    const width = Math.max(16, clip.durationBeats * zoomX);
                    const left = clip.startBeat * zoomX;
                    const peaks = clip.samplePath ? waveformCache[clip.samplePath] : undefined;

                    return (
                      <div
                        key={clip.id}
                        onMouseDown={(e) => handleClipDrag(e, clip, 'move')}
                        style={{
                          left,
                          width,
                          borderColor: isSelected ? '#ffffff' : clip.color,
                          backgroundColor: `${clip.color}28`,
                        }}
                        className={`absolute top-1 bottom-1 rounded border overflow-hidden cursor-grab active:cursor-grabbing select-none flex flex-col ${
                          isSelected ? 'ring-1 ring-white z-10' : ''
                        }`}
                      >
                        <div
                          style={{ backgroundColor: clip.color }}
                          className="h-4 px-1.5 text-[10px] font-semibold text-[#0b0c0f] flex items-center justify-between truncate"
                        >
                          <span className="truncate">{clip.name}</span>
                          <span className="text-[8px] uppercase opacity-75">{clip.type}</span>
                        </div>

                        {/* Clip Content Visualization */}
                        <div className="flex-1 relative px-1 flex items-center overflow-hidden">
                          {clip.type === 'audio' && peaks && (
                            <div className="w-full h-full flex items-center gap-[1px]">
                              {peaks.map((pk, idx) => (
                                <div
                                  key={idx}
                                  className="flex-1 rounded-xs"
                                  style={{
                                    backgroundColor: clip.color,
                                    height: `${Math.max(10, pk * 92)}%`,
                                    opacity: 0.85,
                                  }}
                                />
                              ))}
                            </div>
                          )}

                          {clip.type === 'pattern' && (
                            <div className="w-full h-full flex items-center gap-0.5 opacity-80">
                              {Array.from({ length: Math.min(16, Math.ceil(clip.durationBeats * 4)) }, (_, i) => (
                                <div key={i} className="flex-1 h-2 rounded-xs bg-white/40" />
                              ))}
                            </div>
                          )}

                          {clip.type === 'automation' && clip.automationPoints && (
                            <svg
                              className="w-full h-full cursor-crosshair"
                              viewBox={`0 0 ${clip.durationBeats} 1`}
                              preserveAspectRatio="none"
                              onDoubleClick={(ev) => {
                                ev.stopPropagation();
                                const r = ev.currentTarget.getBoundingClientRect();
                                const bx = ((ev.clientX - r.left) / r.width) * clip.durationBeats;
                                const vy = 1 - (ev.clientY - r.top) / r.height;
                                upsertAutomationPoint(clip.id, {
                                  id: `ap-${Date.now()}`,
                                  beat: Math.max(0, Math.min(clip.durationBeats, bx)),
                                  value: Math.max(0, Math.min(1, vy)),
                                  curve: 'linear',
                                });
                              }}
                            >
                              <polyline
                                fill="none"
                                stroke="#22d3ee"
                                strokeWidth="0.04"
                                points={[...clip.automationPoints]
                                  .sort((a, b) => a.beat - b.beat)
                                  .map((pt) => `${pt.beat},${1 - pt.value}`)
                                  .join(' ')}
                              />
                              {clip.automationPoints.map((pt) => (
                                <circle key={pt.id} cx={pt.beat} cy={1 - pt.value} r="0.09" fill="#ffffff" />
                              ))}
                            </svg>
                          )}
                        </div>

                        {/* Resize Handle */}
                        <div
                          onMouseDown={(e) => handleClipDrag(e, clip, 'resize')}
                          className="absolute right-0 top-0 bottom-0 w-2 cursor-ew-resize hover:bg-white/30"
                        />
                      </div>
                    );
                  })}
                </div>
              );
            })}

            {/* Playhead Cursor */}
            <div
              style={{ left: playheadBeat * zoomX }}
              className="absolute top-0 bottom-0 w-[2px] bg-[#ff6b2b] pointer-events-none z-20 shadow-[0_0_8px_#ff6b2b]"
            />
          </div>
        </div>
      </div>
    </section>
  );
};
