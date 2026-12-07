import React, { useEffect, useState } from 'react';
import { X, Volume2, Scissors } from 'lucide-react';
import { useDawStore } from '@/store/useDawStore';
import { RotaryKnob } from '@/components/common/RotaryKnob';
import { FACTORY_INSTRUMENT_PRESETS } from '@shared/presets';
import { sonoraEngine } from '@/audio/AudioEngine';
import { extractWaveformPeaks } from '@/utils/audioUtils';
import type { InstrumentParams } from '@shared/types';

export const InstrumentRackWindow: React.FC = () => {
  const { project, openInstrumentTarget, setOpenInstrumentTarget, updateSequencerChannel, setStatus } = useDawStore();
  const [samplePeaks, setSamplePeaks] = useState<number[]>([]);

  const pattern = openInstrumentTarget
    ? project.patterns.find((p) => p.id === openInstrumentTarget.patternId)
    : null;
  const channel = pattern && openInstrumentTarget
    ? pattern.channels.find((c) => c.id === openInstrumentTarget.channelId)
    : null;

  useEffect(() => {
    const loadPeaks = async () => {
      if (channel?.instrument.type === 'sampler' && channel.instrument.config.samplePath) {
        const buf = await sonoraEngine.ensureSampleLoaded(channel.instrument.config.samplePath);
        if (buf) setSamplePeaks(extractWaveformPeaks(buf, 120));
      }
    };
    loadPeaks();
  }, [channel?.id, channel?.instrument.type === 'sampler' ? channel.instrument.config.samplePath : null]);

  if (!openInstrumentTarget || !channel) return null;

  const inst = channel.instrument;
  const setInst = (next: InstrumentParams) => updateSequencerChannel(channel.id, { instrument: next });

  const handleDetectTransients = async () => {
    if (inst.type !== 'sampler' || !inst.config.samplePath) return;
    const buf = await sonoraEngine.ensureSampleLoaded(inst.config.samplePath);
    if (!buf) return;
    const slices = sonoraEngine.getSampleDecoder().detectTransients(buf, 0.35, 0.08);
    setInst({ ...inst, config: { ...inst.config, mode: 'slice', slices } });
    setStatus(`Detected ${slices.length} transient slices in ${inst.config.sampleName}`);
  };

  return (
    <div className="fixed bottom-10 right-6 w-[540px] bg-[#161922] border border-[#363d4f] rounded-lg shadow-2xl z-40 overflow-hidden">
      <div className="h-9 bg-[#1d212d] border-b border-[#2c3342] px-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: channel.color }} />
          <span className="text-xs font-bold text-[#e6e8ec]">{channel.name}</span>
          <span className="text-[10px] uppercase px-1.5 py-0.5 rounded bg-[#0e1015] text-[#ff8c5a] border border-[#2c3342]">
            {inst.type}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <select
            value=""
            onChange={(e) => {
              const p = FACTORY_INSTRUMENT_PRESETS.find((pr) => pr.id === e.target.value);
              if (p) setInst(JSON.parse(JSON.stringify(p.instrument)));
            }}
            className="bg-[#0e1015] border border-[#2c3342] rounded px-1.5 py-0.5 text-[10px] text-[#22d3ee]"
          >
            <option value="">Load Factory Preset...</option>
            {FACTORY_INSTRUMENT_PRESETS.map((p) => (
              <option key={p.id} value={p.id}>
                [{p.genre}] {p.name}
              </option>
            ))}
          </select>

          <button
            onClick={() => sonoraEngine.auditionNote(inst, channel.id, channel.mixerChannelId, 60 + channel.pitch, 118, 0.5)}
            className="daw-toolbar-btn text-[10px] text-[#10b981]"
          >
            <Volume2 className="w-3 h-3" /> Test Note
          </button>

          <button onClick={() => setOpenInstrumentTarget(null)} className="text-[#9aa2b1] hover:text-white cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="p-3 space-y-3 max-h-[420px] overflow-y-auto">
        {inst.type === 'sampler' && (
          <div className="space-y-3">
            <div className="bg-[#0d0f14] border border-[#252a36] rounded p-2">
              <div className="flex items-center justify-between text-[10px] text-[#9aa2b1] mb-1">
                <span>{inst.config.sampleName || 'No sample loaded'}</span>
                <span>Slices: {inst.config.slices.length}</span>
              </div>
              <div className="h-16 relative flex items-center gap-[1px]">
                {samplePeaks.map((pk, idx) => (
                  <div
                    key={idx}
                    className="flex-1 bg-[#ff6b2b] rounded-xs"
                    style={{ height: `${Math.max(6, pk * 100)}%` }}
                  />
                ))}
                {inst.config.slices.map((s, idx) => (
                  <div
                    key={idx}
                    style={{ left: `${s * 100}%` }}
                    className="absolute top-0 bottom-0 w-[1px] bg-[#22d3ee]"
                  />
                ))}
              </div>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <button
                onClick={() => setInst({ ...inst, config: { ...inst.config, reverse: !inst.config.reverse } })}
                className={`daw-toolbar-btn ${inst.config.reverse ? 'active' : ''}`}
              >
                Reverse
              </button>
              <button
                onClick={() => setInst({ ...inst, config: { ...inst.config, loop: !inst.config.loop, mode: !inst.config.loop ? 'loop' : 'oneshot' } })}
                className={`daw-toolbar-btn ${inst.config.loop ? 'active' : ''}`}
              >
                Loop
              </button>
              <button onClick={handleDetectTransients} className="daw-toolbar-btn text-[#22d3ee]">
                <Scissors className="w-3 h-3" /> Detect Transients / Chop
              </button>
            </div>

            <div className="flex flex-wrap gap-3">
              <RotaryKnob label="Start" value={inst.config.sampleStart} min={0} max={0.95} step={0.01} onChange={(v) => setInst({ ...inst, config: { ...inst.config, sampleStart: v } })} />
              <RotaryKnob label="End" value={inst.config.sampleEnd} min={0.05} max={1} step={0.01} onChange={(v) => setInst({ ...inst, config: { ...inst.config, sampleEnd: v } })} />
              <RotaryKnob label="Pitch" value={inst.config.pitchSemitones} min={-24} max={24} step={1} unit="st" onChange={(v) => setInst({ ...inst, config: { ...inst.config, pitchSemitones: v } })} />
              <RotaryKnob label="Stretch" value={inst.config.playbackRate} min={0.5} max={2} step={0.02} unit="x" onChange={(v) => setInst({ ...inst, config: { ...inst.config, playbackRate: v } })} />
              <RotaryKnob label="Attack" value={inst.config.envelope.attack} min={0.001} max={1} step={0.005} unit="s" onChange={(v) => setInst({ ...inst, config: { ...inst.config, envelope: { ...inst.config.envelope, attack: v } } })} />
              <RotaryKnob label="Release" value={inst.config.envelope.release} min={0.01} max={2} step={0.01} unit="s" onChange={(v) => setInst({ ...inst, config: { ...inst.config, envelope: { ...inst.config.envelope, release: v } } })} />
            </div>
          </div>
        )}

        {inst.type === '808' && (
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-[11px]">
              <span className="text-[#9aa2b1]">Wave:</span>
              {(['sine', 'triangle', 'sawtooth'] as const).map((w) => (
                <button
                  key={w}
                  onClick={() => setInst({ ...inst, config: { ...inst.config, waveform: w } })}
                  className={`daw-toolbar-btn ${inst.config.waveform === w ? 'active' : ''}`}
                >
                  {w}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap gap-3">
              <RotaryKnob label="Sub Level" value={inst.config.subLevel} min={0} max={1} step={0.02} onChange={(v) => setInst({ ...inst, config: { ...inst.config, subLevel: v } })} />
              <RotaryKnob label="Distortion" value={inst.config.distortion} min={0} max={1} step={0.02} onChange={(v) => setInst({ ...inst, config: { ...inst.config, distortion: v } })} />
              <RotaryKnob label="Saturation" value={inst.config.saturation} min={0} max={1} step={0.02} onChange={(v) => setInst({ ...inst, config: { ...inst.config, saturation: v } })} />
              <RotaryKnob label="Harmonics" value={inst.config.harmonics} min={0} max={1} step={0.02} onChange={(v) => setInst({ ...inst, config: { ...inst.config, harmonics: v } })} />
              <RotaryKnob label="Punch Env" value={inst.config.pitchEnvAmount} min={0} max={36} step={1} unit="st" onChange={(v) => setInst({ ...inst, config: { ...inst.config, pitchEnvAmount: v } })} />
              <RotaryKnob label="Glide" value={inst.config.glide} min={0} max={0.5} step={0.01} unit="s" onChange={(v) => setInst({ ...inst, config: { ...inst.config, glide: v } })} />
              <RotaryKnob label="Cutoff" value={inst.config.filterCutoff} min={80} max={10000} step={40} unit="Hz" onChange={(v) => setInst({ ...inst, config: { ...inst.config, filterCutoff: v } })} />
              <RotaryKnob label="Decay" value={inst.config.envelope.decay} min={0.05} max={2.0} step={0.02} unit="s" onChange={(v) => setInst({ ...inst, config: { ...inst.config, envelope: { ...inst.config.envelope, decay: v } } })} />
            </div>
          </div>
        )}

        {inst.type === 'synth' && (
          <div className="space-y-3">
            <div className="flex items-center gap-3 text-[11px] flex-wrap">
              <label className="flex items-center gap-1">
                Osc 1:
                <select
                  value={inst.config.osc1Wave}
                  onChange={(e) => setInst({ ...inst, config: { ...inst.config, osc1Wave: e.target.value as any } })}
                  className="bg-[#0e1015] border border-[#2a303d] rounded px-1 py-0.5"
                >
                  <option value="sawtooth">Saw</option>
                  <option value="square">Square</option>
                  <option value="triangle">Triangle</option>
                  <option value="sine">Sine</option>
                </select>
              </label>
              <label className="flex items-center gap-1">
                Osc 2:
                <select
                  value={inst.config.osc2Wave}
                  onChange={(e) => setInst({ ...inst, config: { ...inst.config, osc2Wave: e.target.value as any } })}
                  className="bg-[#0e1015] border border-[#2a303d] rounded px-1 py-0.5"
                >
                  <option value="sawtooth">Saw</option>
                  <option value="square">Square</option>
                  <option value="triangle">Triangle</option>
                  <option value="sine">Sine</option>
                </select>
              </label>
              <label className="flex items-center gap-1">
                Unison:
                <select
                  value={inst.config.unisonVoices}
                  onChange={(e) => setInst({ ...inst, config: { ...inst.config, unisonVoices: Number(e.target.value) as any } })}
                  className="bg-[#0e1015] border border-[#2a303d] rounded px-1 py-0.5"
                >
                  {[1, 2, 3, 4].map((u) => <option key={u} value={u}>{u}v</option>)}
                </select>
              </label>
              <label className="flex items-center gap-1">
                LFO Target:
                <select
                  value={inst.config.lfoTarget}
                  onChange={(e) => setInst({ ...inst, config: { ...inst.config, lfoTarget: e.target.value as any } })}
                  className="bg-[#0e1015] border border-[#2a303d] rounded px-1 py-0.5"
                >
                  <option value="filter">Filter</option>
                  <option value="pitch">Pitch</option>
                  <option value="amp">Amp</option>
                </select>
              </label>
            </div>

            <div className="flex flex-wrap gap-3">
              <RotaryKnob label="Osc2 Mix" value={inst.config.osc2Mix} min={0} max={1} step={0.02} onChange={(v) => setInst({ ...inst, config: { ...inst.config, osc2Mix: v } })} />
              <RotaryKnob label="Detune" value={inst.config.detuneCents} min={0} max={50} step={1} unit="ct" onChange={(v) => setInst({ ...inst, config: { ...inst.config, detuneCents: v } })} />
              <RotaryKnob label="Noise" value={inst.config.noiseLevel} min={0} max={0.5} step={0.01} onChange={(v) => setInst({ ...inst, config: { ...inst.config, noiseLevel: v } })} />
              <RotaryKnob label="Cutoff" value={inst.config.filterCutoff} min={60} max={18000} step={50} unit="Hz" onChange={(v) => setInst({ ...inst, config: { ...inst.config, filterCutoff: v } })} />
              <RotaryKnob label="Resonance" value={inst.config.filterResonance} min={0.5} max={18} step={0.2} onChange={(v) => setInst({ ...inst, config: { ...inst.config, filterResonance: v } })} />
              <RotaryKnob label="LFO Rate" value={inst.config.lfoRate} min={0.1} max={15} step={0.1} unit="Hz" onChange={(v) => setInst({ ...inst, config: { ...inst.config, lfoRate: v } })} />
              <RotaryKnob label="LFO Depth" value={inst.config.lfoDepth} min={0} max={1} step={0.02} onChange={(v) => setInst({ ...inst, config: { ...inst.config, lfoDepth: v } })} />
              <RotaryKnob label="Attack" value={inst.config.envelope.attack} min={0.002} max={1.5} step={0.01} unit="s" onChange={(v) => setInst({ ...inst, config: { ...inst.config, envelope: { ...inst.config.envelope, attack: v } } })} />
              <RotaryKnob label="Release" value={inst.config.envelope.release} min={0.02} max={2.5} step={0.02} unit="s" onChange={(v) => setInst({ ...inst, config: { ...inst.config, envelope: { ...inst.config.envelope, release: v } } })} />
            </div>
          </div>
        )}

        {inst.type === 'drumsynth' && (
          <div className="space-y-3">
            <div className="flex items-center gap-1.5">
              {(['kick', 'snare', 'hihat', 'clap', 'perc'] as const).map((dt) => (
                <button
                  key={dt}
                  onClick={() => setInst({ ...inst, config: { ...inst.config, drumType: dt } })}
                  className={`daw-toolbar-btn uppercase ${inst.config.drumType === dt ? 'active' : ''}`}
                >
                  {dt}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap gap-3">
              <RotaryKnob label="Pitch" value={inst.config.pitch} min={30} max={800} step={2} unit="Hz" onChange={(v) => setInst({ ...inst, config: { ...inst.config, pitch: v } })} />
              <RotaryKnob label="Decay" value={inst.config.decay} min={0.03} max={1.2} step={0.01} unit="s" onChange={(v) => setInst({ ...inst, config: { ...inst.config, decay: v } })} />
              <RotaryKnob label="Tone" value={inst.config.tone} min={0} max={1} step={0.02} onChange={(v) => setInst({ ...inst, config: { ...inst.config, tone: v } })} />
              <RotaryKnob label="Punch" value={inst.config.punch} min={0} max={1} step={0.02} onChange={(v) => setInst({ ...inst, config: { ...inst.config, punch: v } })} />
              <RotaryKnob label="Noise" value={inst.config.noiseMix} min={0} max={1} step={0.02} onChange={(v) => setInst({ ...inst, config: { ...inst.config, noiseMix: v } })} />
              <RotaryKnob label="Drive" value={inst.config.drive} min={0} max={1} step={0.02} onChange={(v) => setInst({ ...inst, config: { ...inst.config, drive: v } })} />
            </div>
          </div>
        )}

        {inst.type === 'cowbell' && (
          <div className="flex flex-wrap gap-3">
            <RotaryKnob label="Tuning" value={inst.config.tuning} min={250} max={1100} step={5} unit="Hz" onChange={(v) => setInst({ ...inst, config: { ...inst.config, tuning: v } })} />
            <RotaryKnob label="Metallic" value={inst.config.metallic} min={0} max={1} step={0.02} onChange={(v) => setInst({ ...inst, config: { ...inst.config, metallic: v } })} />
            <RotaryKnob label="Resonance" value={inst.config.resonance} min={0} max={1} step={0.02} onChange={(v) => setInst({ ...inst, config: { ...inst.config, resonance: v } })} />
            <RotaryKnob label="Distortion" value={inst.config.distortion} min={0} max={1} step={0.02} onChange={(v) => setInst({ ...inst, config: { ...inst.config, distortion: v } })} />
            <RotaryKnob label="Pitch Mod" value={inst.config.pitchMod} min={0} max={1} step={0.02} onChange={(v) => setInst({ ...inst, config: { ...inst.config, pitchMod: v } })} />
            <RotaryKnob label="Decay" value={inst.config.decay} min={0.05} max={1.0} step={0.01} unit="s" onChange={(v) => setInst({ ...inst, config: { ...inst.config, decay: v } })} />
          </div>
        )}
      </div>
    </div>
  );
};
