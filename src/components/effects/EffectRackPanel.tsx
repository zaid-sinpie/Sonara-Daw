import React, { useEffect, useState } from 'react';
import { ArrowUp, ArrowDown, Power, Trash2, Save, FolderDown } from 'lucide-react';
import { useDawStore } from '@/store/useDawStore';
import { EFFECT_DEFINITIONS } from '@shared/effectDefinitions';
import type { EffectType } from '@shared/types';
import { RotaryKnob } from '@/components/common/RotaryKnob';

export const EffectRackPanel: React.FC = () => {
  const {
    project,
    openEffectsMixerId,
    addEffectToMixer,
    removeEffectFromMixer,
    moveEffectInMixer,
    updateEffectParams,
    setStatus,
  } = useDawStore();

  const [selectedEffectId, setSelectedEffectId] = useState<string | null>(null);
  const [savedPresets, setSavedPresets] = useState<Array<{ id: string; name: string; targetType: string; data: any }>>([]);

  const channel =
    project.mixerChannels.find((c) => c.id === openEffectsMixerId) ?? project.mixerChannels[0];
  const selectedEffect =
    channel.effects.find((fx) => fx.id === selectedEffectId) ?? channel.effects[0] ?? null;

  useEffect(() => {
    const load = async () => {
      if (window.sonoraAPI) {
        const list = await window.sonoraAPI.presets.list({ kind: 'effect' });
        setSavedPresets(list);
      }
    };
    load();
  }, []);

  const handleSavePreset = async () => {
    if (!selectedEffect || !window.sonoraAPI) return;
    const presetName = `${selectedEffect.name} ${new Date().toLocaleTimeString()}`;
    await window.sonoraAPI.presets.save({
      kind: 'effect',
      targetType: selectedEffect.type,
      name: presetName,
      data: { mix: selectedEffect.mix, params: selectedEffect.params },
    });
    const list = await window.sonoraAPI.presets.list({ kind: 'effect' });
    setSavedPresets(list);
    setStatus(`Saved effect preset: ${presetName}`);
  };

  const def = selectedEffect ? EFFECT_DEFINITIONS.find((d) => d.type === selectedEffect.type) : null;
  const matchingPresets = selectedEffect
    ? savedPresets.filter((p) => p.targetType === selectedEffect.type)
    : [];

  return (
    <div className="h-full flex flex-col overflow-hidden">
      <div className="h-8 bg-[#181c24] border-b border-[#252a34] px-2 flex items-center justify-between gap-2">
        <span className="text-[11px] font-bold text-[#ff8c5a] truncate">{channel.name} FX</span>
        <select
          value=""
          onChange={(e) => {
            if (e.target.value) {
              addEffectToMixer(channel.id, e.target.value as EffectType);
            }
          }}
          className="bg-[#0e1015] border border-[#2a303d] rounded px-1.5 py-0.5 text-[10px] text-[#e6e8ec] max-w-[140px]"
        >
          <option value="">+ Add Effect (24)</option>
          {EFFECT_DEFINITIONS.map((d) => (
            <option key={d.type} value={d.type}>
              {d.name}
            </option>
          ))}
        </select>
      </div>

      {/* Effect Slots */}
      <div className="max-h-36 overflow-y-auto border-b border-[#242936] divide-y divide-[#1d212b]">
        {channel.effects.map((fx, idx) => (
          <div
            key={fx.id}
            onClick={() => setSelectedEffectId(fx.id)}
            className={`px-2 py-1 flex items-center justify-between gap-1 cursor-pointer ${
              selectedEffect?.id === fx.id ? 'bg-[#222836]' : 'hover:bg-[#191d26]'
            }`}
          >
            <button
              onClick={(e) => {
                e.stopPropagation();
                updateEffectParams(channel.id, fx.id, { bypassed: !fx.bypassed });
              }}
              className={`p-0.5 rounded ${fx.bypassed ? 'text-[#505766]' : 'text-[#10b981]'}`}
              title="Toggle Bypass"
            >
              <Power className="w-3 h-3" />
            </button>
            <span className={`text-[11px] flex-1 truncate ${fx.bypassed ? 'line-through text-[#656d7c]' : 'text-[#e6e8ec]'}`}>
              {idx + 1}. {fx.name}
            </span>
            <button
              onClick={(e) => {
                e.stopPropagation();
                moveEffectInMixer(channel.id, fx.id, -1);
              }}
              className="p-0.5 text-[#656d7c] hover:text-white"
            >
              <ArrowUp className="w-3 h-3" />
            </button>
            <button
              onClick={(e) => {
                e.stopPropagation();
                moveEffectInMixer(channel.id, fx.id, 1);
              }}
              className="p-0.5 text-[#656d7c] hover:text-white"
            >
              <ArrowDown className="w-3 h-3" />
            </button>
            <button
              onClick={(e) => {
                e.stopPropagation();
                removeEffectFromMixer(channel.id, fx.id);
              }}
              className="p-0.5 text-[#656d7c] hover:text-[#f43f5e]"
            >
              <Trash2 className="w-3 h-3" />
            </button>
          </div>
        ))}
        {!channel.effects.length && (
          <div className="p-3 text-center text-[10px] text-[#656d7c]">
            No effects loaded. Select any of the 24 built-in DSP effects above.
          </div>
        )}
      </div>

      {/* Selected Effect Parameters */}
      {selectedEffect && def && (
        <div className="flex-1 overflow-y-auto p-2 space-y-2">
          <div className="flex items-center justify-between gap-1 border-b border-[#232834] pb-1.5">
            <div>
              <div className="text-xs font-semibold text-[#e6e8ec]">{def.name}</div>
              <div className="text-[9px] text-[#656d7c]">{def.category}</div>
            </div>
            <div className="flex items-center gap-1">
              {matchingPresets.length > 0 && (
                <select
                  value=""
                  onChange={(e) => {
                    const found = matchingPresets.find((p) => p.id === e.target.value);
                    if (found) {
                      updateEffectParams(channel.id, selectedEffect.id, found.data);
                    }
                  }}
                  className="bg-[#0e1015] border border-[#2a303d] rounded px-1 py-0.5 text-[10px] text-[#22d3ee]"
                >
                  <option value="">Load Preset</option>
                  {matchingPresets.map((p) => (
                    <option key={p.id} value={p.id}>{p.name}</option>
                  ))}
                </select>
              )}
              <button onClick={handleSavePreset} className="daw-toolbar-btn p-1" title="Save Effect Preset">
                <Save className="w-3 h-3 text-[#10b981]" />
              </button>
            </div>
          </div>

          <div className="flex flex-wrap gap-3 justify-start">
            <RotaryKnob
              label="Wet/Dry"
              value={selectedEffect.mix}
              min={0}
              max={1}
              step={0.02}
              color="#22d3ee"
              onChange={(v) => updateEffectParams(channel.id, selectedEffect.id, { mix: v })}
            />
            {def.params.map((pDef) => (
              <RotaryKnob
                key={pDef.key}
                label={pDef.label}
                value={selectedEffect.params[pDef.key] ?? pDef.defaultValue}
                min={pDef.min}
                max={pDef.max}
                step={pDef.step}
                unit={pDef.unit}
                onChange={(v) =>
                  updateEffectParams(channel.id, selectedEffect.id, {
                    params: { [pDef.key]: v },
                  })
                }
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
