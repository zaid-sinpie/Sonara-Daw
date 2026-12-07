import React, { useState } from 'react';
import { Plug, RefreshCw, X, CheckCircle2, Info } from 'lucide-react';
import { useDawStore } from '@/store/useDawStore';
import { EFFECT_DEFINITIONS } from '@shared/effectDefinitions';

export const PluginManagerModal: React.FC = () => {
  const { activeModal, setActiveModal, scannedVstPlugins, vstScanNotice, setVstScanResult } = useDawStore();
  const [scanning, setScanning] = useState(false);

  if (activeModal !== 'plugins') return null;

  const handleScanVst3 = async () => {
    if (!window.sonoraAPI) return;
    setScanning(true);
    try {
      const res = await window.sonoraAPI.plugins.scanVst3();
      setVstScanResult(res.plugins, res.nativeHostNotice);
    } finally {
      setScanning(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/65 flex items-center justify-center z-50">
      <div className="w-[620px] max-h-[85vh] bg-[#161922] border border-[#323848] rounded-lg shadow-2xl flex flex-col overflow-hidden">
        <div className="h-10 bg-[#1c202b] border-b border-[#2b3140] px-4 flex items-center justify-between">
          <span className="font-bold text-sm text-[#e6e8ec] flex items-center gap-2">
            <Plug className="w-4 h-4 text-[#22d3ee]" /> SONORA Plugin & VST3 Compatibility Manager
          </span>
          <button onClick={() => setActiveModal(null)} className="text-[#9aa2b1] hover:text-white">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-4 overflow-y-auto text-xs">
          {/* Built-in Instruments & Effects */}
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#10b981] mb-1.5">
              Built-in Native AudioWorklet / WebAudio Modules (5 Instruments + {EFFECT_DEFINITIONS.length} DSP Effects)
            </div>
            <div className="grid grid-cols-3 gap-1.5 max-h-40 overflow-y-auto">
              {['Sampler', '808 Bass Synth', 'Poly Synth', 'Drum Synth', 'Cowbell Synth'].map((inst) => (
                <div key={inst} className="px-2 py-1 rounded bg-[#101319] border border-[#242a36] flex items-center gap-1.5">
                  <CheckCircle2 className="w-3 h-3 text-[#10b981]" />
                  <span>{inst}</span>
                </div>
              ))}
              {EFFECT_DEFINITIONS.map((fx) => (
                <div key={fx.type} className="px-2 py-1 rounded bg-[#101319] border border-[#242a36] flex items-center gap-1.5">
                  <CheckCircle2 className="w-3 h-3 text-[#10b981]" />
                  <span className="truncate">{fx.name}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Windows VST3 Scanner */}
          <div className="space-y-2 border-t border-[#262b38] pt-3">
            <div className="flex items-center justify-between">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#ff8c5a]">
                Windows External VST3 Scanner
              </div>
              <button onClick={handleScanVst3} disabled={scanning} className="daw-toolbar-btn text-[#22d3ee]">
                <RefreshCw className={`w-3.5 h-3.5 ${scanning ? 'animate-spin' : ''}`} />
                {scanning ? 'Scanning...' : 'Scan System VST3 Folders'}
              </button>
            </div>

            <div className="p-2.5 rounded bg-[#101319] border border-[#283040] text-[11px] text-[#9aa2b1] flex items-start gap-2">
              <Info className="w-4 h-4 text-[#22d3ee] shrink-0 mt-0.5" />
              <span>
                {vstScanNotice ||
                  'SONORA scans Windows VST3 directories (C:\\Program Files\\Common Files\\VST3) via the main process. Because Electron renderers sandbox Web Audio AudioWorklets, real-time audio execution of third-party C++ .vst3 binaries is architected via the separate out-of-process SonoraVstHost C++ subsystem (native/vst3-host) compiled with the Steinberg VST3 SDK.'}
              </span>
            </div>

            {scannedVstPlugins.length > 0 ? (
              <div className="max-h-40 overflow-y-auto border border-[#252a36] rounded divide-y divide-[#1f242f]">
                {scannedVstPlugins.map((pl) => (
                  <div key={pl.id} className="px-3 py-1.5 flex items-center justify-between">
                    <div>
                      <div className="font-medium text-[#e6e8ec]">{pl.name} <span className="text-[10px] text-[#656d7c]">({pl.vendor})</span></div>
                      <div className="text-[10px] text-[#656d7c] truncate max-w-[420px]">{pl.path}</div>
                    </div>
                    <span className={`text-[10px] px-1.5 py-0.5 rounded ${pl.compatible ? 'bg-[#10b981]/20 text-[#10b981]' : 'bg-[#f59e0b]/20 text-[#f59e0b]'}`}>
                      {pl.compatible ? 'Host Ready' : 'Scanned'}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-[11px] text-[#656d7c] italic">
                Click "Scan System VST3 Folders" to inspect installed .vst3 plugins on this Windows machine.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
