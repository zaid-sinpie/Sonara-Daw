import React from 'react';
import { VolumeX, Headphones, Plus, Sparkles } from 'lucide-react';
import { useDawStore } from '@/store/useDawStore';
import { RotaryKnob } from '@/components/common/RotaryKnob';
import { MeterBar } from '@/components/common/MeterBar';
import { linearToDb } from '@/utils/audioUtils';
import { EffectRackPanel } from '@/components/effects/EffectRackPanel';

export const MixerPanel: React.FC = () => {
  const {
    project,
    meters,
    openEffectsMixerId,
    setOpenEffectsMixerId,
    updateMixerChannel,
    setMixerSend,
    mutateProject,
    createAutomationClip,
    playheadBeat,
  } = useDawStore();

  const handleAddMixerChannel = () => {
    mutateProject((p) => {
      const inserts = p.mixerChannels.filter((c) => !c.isMaster && !c.isSend);
      const nextNum = inserts.length + 1;
      const newId = `ch-${Date.now()}`;
      p.mixerChannels.splice(p.mixerChannels.length - 2, 0, {
        id: newId,
        index: nextNum,
        name: `Insert ${nextNum}`,
        color: '#38bdf8',
        isMaster: false,
        volume: 0.9,
        pan: 0,
        stereoSeparation: 1,
        mute: false,
        solo: false,
        routeToId: 'master',
        sends: [
          { targetChannelId: 'send-reverb', amount: 0 },
          { targetChannelId: 'send-delay', amount: 0 },
        ],
        effects: [],
      });
    }, true, true);
  };

  return (
    <div className="h-full flex bg-[#121419] overflow-hidden">
      {/* Mixer Strips */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <div className="h-8 bg-[#181c24] border-b border-[#252a34] px-2 flex items-center justify-between">
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#cfd4de]">Mixer Console</span>
          <button onClick={handleAddMixerChannel} className="daw-toolbar-btn text-[10px]">
            <Plus className="w-3 h-3 text-[#22d3ee]" /> Add Insert Bus
          </button>
        </div>

        <div className="flex-1 flex overflow-x-auto divide-x divide-[#1f242f] p-1 gap-1">
          {project.mixerChannels.map((ch) => {
            const isSelected = ch.id === openEffectsMixerId;
            const level = meters[ch.id];
            const dbText = linearToDb(ch.volume).toFixed(1);

            return (
              <div
                key={ch.id}
                onClick={() => setOpenEffectsMixerId(ch.id)}
                className={`w-24 shrink-0 rounded border flex flex-col justify-between p-1.5 cursor-pointer transition-colors ${
                  isSelected
                    ? 'bg-[#1b202b] border-[#ff6b2b]'
                    : 'bg-[#151820] border-[#242936] hover:border-[#363d4f]'
                }`}
              >
                {/* Header */}
                <div>
                  <div className="flex items-center justify-between gap-1 mb-1">
                    <span className="text-[9px] font-mono text-[#656d7c]">{ch.isMaster ? 'M' : ch.index}</span>
                    <input
                      type="color"
                      value={ch.color}
                      onChange={(e) => updateMixerChannel(ch.id, { color: e.target.value })}
                      className="w-3 h-3 bg-transparent border-0 p-0 cursor-pointer"
                      title="Channel Color"
                    />
                  </div>
                  <input
                    value={ch.name}
                    onChange={(e) => updateMixerChannel(ch.id, { name: e.target.value })}
                    className="w-full bg-[#0e1015] border border-[#242936] rounded px-1 py-0.5 text-[10px] font-medium text-[#e6e8ec] text-center truncate focus:outline-none"
                  />
                </div>

                {/* Pan & Send Knobs */}
                <div className="flex items-center justify-around my-1">
                  <RotaryKnob
                    label="Pan"
                    value={ch.pan}
                    min={-1}
                    max={1}
                    step={0.02}
                    size={26}
                    color="#22d3ee"
                    onChange={(v) => updateMixerChannel(ch.id, { pan: v })}
                  />
                  {!ch.isMaster && !ch.isSend && (
                    <RotaryKnob
                      label="Rev"
                      value={ch.sends.find((s) => s.targetChannelId === 'send-reverb')?.amount ?? 0}
                      min={0}
                      max={1}
                      step={0.02}
                      size={26}
                      color="#14b8a6"
                      onChange={(v) => setMixerSend(ch.id, 'send-reverb', v)}
                    />
                  )}
                </div>

                {/* Fader & Meter */}
                <div className="flex items-center justify-center gap-2 my-1 flex-1">
                  <div className="flex flex-col items-center h-24 justify-between">
                    <input
                      type="range"
                      min={0}
                      max={1.4}
                      step={0.01}
                      value={ch.volume}
                      onChange={(e) => updateMixerChannel(ch.id, { volume: Number(e.target.value) })}
                      style={{ writingMode: 'vertical-lr', direction: 'rtl' }}
                      className="h-20 w-4 accent-[#ff6b2b] cursor-pointer"
                      title={`${ch.name} Volume (${dbText} dB)`}
                    />
                    <span className="text-[9px] font-mono text-[#9aa2b1] tabular-nums">{dbText}dB</span>
                  </div>
                  <MeterBar levels={level} height={86} width={12} />
                </div>

                {/* Solo / Mute / Auto / Route */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-1">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        updateMixerChannel(ch.id, { mute: !ch.mute }, true);
                      }}
                      className={`flex-1 py-0.5 rounded flex items-center justify-center ${
                        ch.mute ? 'bg-[#ef4444] text-white' : 'bg-[#212632] text-[#9aa2b1]'
                      }`}
                      title="Mute"
                    >
                      <VolumeX className="w-3 h-3" />
                    </button>
                    {!ch.isMaster && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          updateMixerChannel(ch.id, { solo: !ch.solo }, true);
                        }}
                        className={`flex-1 py-0.5 rounded flex items-center justify-center ${
                          ch.solo ? 'bg-[#f59e0b] text-black' : 'bg-[#212632] text-[#9aa2b1]'
                        }`}
                        title="Solo"
                      >
                        <Headphones className="w-3 h-3" />
                      </button>
                    )}
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        createAutomationClip(
                          { kind: 'mixer-volume', targetId: ch.id, paramName: `${ch.name} Vol`, min: 0, max: 1.4 },
                          undefined,
                          playheadBeat,
                          8
                        );
                      }}
                      className="p-0.5 rounded bg-[#212632] text-[#22d3ee] hover:bg-[#2c3342]"
                      title="Automate Channel Volume"
                    >
                      <Sparkles className="w-3 h-3" />
                    </button>
                  </div>

                  {!ch.isMaster && (
                    <select
                      value={ch.routeToId}
                      onChange={(e) => updateMixerChannel(ch.id, { routeToId: e.target.value }, true)}
                      onClick={(e) => e.stopPropagation()}
                      className="w-full bg-[#0e1015] border border-[#252a36] rounded px-1 py-0.5 text-[9px] text-[#9aa2b1]"
                      title="Bus Output Routing"
                    >
                      {project.mixerChannels
                        .filter((target) => target.id !== ch.id)
                        .map((target) => (
                          <option key={target.id} value={target.id}>
                            → {target.name}
                          </option>
                        ))}
                    </select>
                  )}

                  <div className="text-[9px] text-center text-[#656d7c]">
                    FX: {ch.effects.length} {level?.clipping && <span className="text-[#ef4444] font-bold">CLIP</span>}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Right Effect Chain Panel */}
      <div className="w-80 shrink-0 border-l border-[#252a34] bg-[#14171e]">
        <EffectRackPanel />
      </div>
    </div>
  );
};
