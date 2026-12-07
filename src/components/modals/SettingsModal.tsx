import React, { useEffect, useState } from 'react';
import { Settings, X, AlertTriangle } from 'lucide-react';
import { useDawStore } from '@/store/useDawStore';
import { sonoraEngine } from '@/audio/AudioEngine';
import type { BufferSize, SampleRate, ShortcutAction } from '@shared/types';

export const SettingsModal: React.FC = () => {
  const {
    activeModal,
    setActiveModal,
    project,
    bufferSize,
    setSampleRateAndBuffer,
    missingSamples,
    relinkMissingSample,
    shortcuts,
    setShortcuts,
    setStatus,
  } = useDawStore();

  const [outputs, setOutputs] = useState<MediaDeviceInfo[]>([]);
  const [inputs, setInputs] = useState<MediaDeviceInfo[]>([]);
  const [selectedOut, setSelectedOut] = useState(sonoraEngine.getStatus().outputDeviceId);
  const [selectedIn, setSelectedIn] = useState(sonoraEngine.getStatus().inputDeviceId);
  const [capturingAction, setCapturingAction] = useState<ShortcutAction | null>(null);

  useEffect(() => {
    if (activeModal !== 'settings') return;
    navigator.mediaDevices
      ?.enumerateDevices()
      .then((devices) => {
        setOutputs(devices.filter((d) => d.kind === 'audiooutput'));
        setInputs(devices.filter((d) => d.kind === 'audioinput'));
      })
      .catch(() => {});
  }, [activeModal]);

  useEffect(() => {
    if (!capturingAction) return;
    const onKey = (e: KeyboardEvent) => {
      e.preventDefault();
      const parts: string[] = [];
      if (e.ctrlKey) parts.push('Ctrl');
      if (e.shiftKey) parts.push('Shift');
      if (e.altKey) parts.push('Alt');
      if (!['Control', 'Shift', 'Alt'].includes(e.key)) {
        parts.push(e.code);
        const combo = parts.join('+');
        const next = { ...shortcuts, [capturingAction]: combo };
        setShortcuts(next);
        window.sonoraAPI?.settings.set('shortcuts', next);
        setCapturingAction(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [capturingAction, shortcuts]);

  if (activeModal !== 'settings') return null;

  const handleRelink = async (oldPath: string) => {
    if (!window.sonoraAPI) return;
    const picked = await window.sonoraAPI.fs.locateMissingSample(oldPath.split(/[\\/]/).pop() ?? 'sample');
    if (picked) {
      relinkMissingSample(oldPath, picked);
      setStatus(`Relinked sample -> ${picked}`);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/65 flex items-center justify-center z-50">
      <div className="w-[560px] max-h-[85vh] bg-[#161922] border border-[#323848] rounded-lg shadow-2xl flex flex-col overflow-hidden">
        <div className="h-10 bg-[#1c202b] border-b border-[#2b3140] px-4 flex items-center justify-between">
          <span className="font-bold text-sm text-[#e6e8ec] flex items-center gap-2">
            <Settings className="w-4 h-4 text-[#ff6b2b]" /> Audio Engine, Devices & Shortcuts
          </span>
          <button onClick={() => setActiveModal(null)} className="text-[#9aa2b1] hover:text-white">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-4 overflow-y-auto text-xs">
          {/* Audio Hardware */}
          <div className="space-y-2">
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#ff8c5a]">Audio Interface & DSP</div>
            <div className="grid grid-cols-2 gap-3">
              <label className="space-y-1">
                <span className="text-[#9aa2b1]">Output Device</span>
                <select
                  value={selectedOut}
                  onChange={async (e) => {
                    setSelectedOut(e.target.value);
                    await sonoraEngine.setOutputDevice(e.target.value);
                  }}
                  className="w-full bg-[#0e1015] border border-[#2b3140] rounded p-1.5"
                >
                  <option value="default">System Default Output</option>
                  {outputs.map((d) => (
                    <option key={d.deviceId} value={d.deviceId}>
                      {d.label || `Output ${d.deviceId.slice(0, 8)}`}
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-1">
                <span className="text-[#9aa2b1]">Input / Recording Device</span>
                <select
                  value={selectedIn}
                  onChange={(e) => {
                    setSelectedIn(e.target.value);
                    sonoraEngine.setInputDevice(e.target.value);
                  }}
                  className="w-full bg-[#0e1015] border border-[#2b3140] rounded p-1.5"
                >
                  <option value="default">System Default Mic / Line</option>
                  {inputs.map((d) => (
                    <option key={d.deviceId} value={d.deviceId}>
                      {d.label || `Input ${d.deviceId.slice(0, 8)}`}
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-1">
                <span className="text-[#9aa2b1]">Sample Rate</span>
                <select
                  value={project.sampleRate}
                  onChange={(e) => setSampleRateAndBuffer(Number(e.target.value) as SampleRate, bufferSize)}
                  className="w-full bg-[#0e1015] border border-[#2b3140] rounded p-1.5"
                >
                  <option value={44100}>44,100 Hz</option>
                  <option value={48000}>48,000 Hz</option>
                  <option value={88200}>88,200 Hz</option>
                  <option value={96000}>96,000 Hz</option>
                </select>
              </label>

              <label className="space-y-1">
                <span className="text-[#9aa2b1]">Buffer Size / Latency Hint</span>
                <select
                  value={bufferSize}
                  onChange={(e) => setSampleRateAndBuffer(project.sampleRate, Number(e.target.value) as BufferSize)}
                  className="w-full bg-[#0e1015] border border-[#2b3140] rounded p-1.5"
                >
                  <option value={128}>128 samples (Ultra Low Latency)</option>
                  <option value={256}>256 samples (Interactive)</option>
                  <option value={512}>512 samples (Balanced)</option>
                  <option value={1024}>1024 samples (Playback Safe)</option>
                  <option value={2048}>2048 samples (Large Projects)</option>
                </select>
              </label>
            </div>
          </div>

          {/* Missing Samples */}
          {missingSamples.length > 0 && (
            <div className="bg-[#2a1c12] border border-[#f59e0b]/40 rounded p-2.5 space-y-1.5">
              <div className="font-semibold text-[#f59e0b] flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5" /> Missing Project Samples ({missingSamples.length})
              </div>
              {missingSamples.map((mp) => (
                <div key={mp} className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="truncate text-[#e6e8ec]">{mp}</span>
                  <button onClick={() => handleRelink(mp)} className="daw-toolbar-btn text-[#22d3ee]">
                    Relink...
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* Keyboard Shortcuts */}
          <div className="space-y-2">
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#22d3ee]">
              Configurable Keyboard Shortcuts (Click key binding to remap)
            </div>
            <div className="max-h-48 overflow-y-auto border border-[#252a36] rounded divide-y divide-[#1f242f]">
              {(Object.entries(shortcuts) as Array<[ShortcutAction, string]>).map(([action, key]) => (
                <div key={action} className="px-2.5 py-1.5 flex items-center justify-between">
                  <span className="text-[#cfd4de]">{action}</span>
                  <button
                    onClick={() => setCapturingAction(action)}
                    className={`px-2 py-0.5 rounded font-mono text-[10px] border cursor-pointer ${
                      capturingAction === action
                        ? 'bg-[#ff6b2b] text-white border-[#ff6b2b]'
                        : 'bg-[#0e1015] text-[#9aa2b1] border-[#2c3342]'
                    }`}
                  >
                    {capturingAction === action ? 'Press keys...' : key}
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
