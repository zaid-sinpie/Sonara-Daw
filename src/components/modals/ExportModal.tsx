import React, { useState } from 'react';
import { Download, X } from 'lucide-react';
import { useDawStore } from '@/store/useDawStore';
import { OfflineRenderer } from '@/audio/OfflineRenderer';
import { sonoraEngine } from '@/audio/AudioEngine';
import type { ExportOptions } from '@shared/types';

export const ExportModal: React.FC = () => {
  const { project, activeModal, setActiveModal, setStatus } = useDawStore();
  const [format, setFormat] = useState<ExportOptions['format']>('wav');
  const [bitDepth, setBitDepth] = useState<16 | 24 | 32>(24);
  const [sampleRate, setSampleRate] = useState<44100 | 48000>(48000);
  const [channels, setChannels] = useState<'stereo' | 'mono'>('stereo');
  const [mp3Bitrate, setMp3Bitrate] = useState<128 | 192 | 256 | 320>(320);
  const [scope, setScope] = useState<ExportOptions['scope']>('arrangement');
  const [normalize, setNormalize] = useState(true);
  const [dither, setDither] = useState(true);
  const [rendering, setRendering] = useState(false);
  const [progress, setProgress] = useState(0);
  const [progressLabel, setProgressLabel] = useState('');

  if (activeModal !== 'export') return null;

  const handleExport = async () => {
    if (!window.sonoraAPI) return;
    const isMulti = scope === 'stems' || scope === 'mixer';
    const ext = format === 'midi' ? 'mid' : format;

    let targetPath: string | null = null;
    if (isMulti) {
      targetPath = await window.sonoraAPI.export.selectDirectory();
    } else {
      targetPath = await window.sonoraAPI.export.saveDialog({
        defaultName: project.name.replace(/[^\w\- ]+/g, '_'),
        ext,
      });
    }
    if (!targetPath) return;

    setRendering(true);
    setProgress(2);
    setProgressLabel('Initializing offline render engine...');

    try {
      const renderer = new OfflineRenderer(sonoraEngine.getSampleDecoder());
      const files = await renderer.renderProject(
        project,
        {
          format,
          bitDepth,
          sampleRate,
          channels,
          mp3Bitrate,
          scope,
          normalize,
          dither,
          outputPath: targetPath,
        },
        (pct, label) => {
          setProgress(pct);
          setProgressLabel(label);
        }
      );

      for (const f of files) {
        const outFile = isMulti ? `${targetPath}\\${f.name}.${f.ext}` : targetPath;
        await window.sonoraAPI.export.writeBytes({ filePath: outFile, bytes: f.bytes });
      }
      setStatus(`Exported ${files.length} file(s) successfully`);
      setActiveModal(null);
    } catch (err) {
      setProgressLabel(`Export failed: ${(err as Error).message}`);
    } finally {
      setRendering(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/65 flex items-center justify-center z-50">
      <div className="w-[460px] bg-[#161922] border border-[#323848] rounded-lg shadow-2xl overflow-hidden">
        <div className="h-10 bg-[#1c202b] border-b border-[#2b3140] px-4 flex items-center justify-between">
          <span className="font-bold text-sm text-[#e6e8ec] flex items-center gap-2">
            <Download className="w-4 h-4 text-[#10b981]" /> Export Audio & Stems
          </span>
          <button onClick={() => !rendering && setActiveModal(null)} className="text-[#9aa2b1] hover:text-white">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-3 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <label className="space-y-1">
              <span className="text-[#9aa2b1]">Format</span>
              <select value={format} onChange={(e) => setFormat(e.target.value as any)} className="w-full bg-[#0e1015] border border-[#2b3140] rounded p-1.5">
                <option value="wav">WAV (Uncompressed)</option>
                <option value="mp3">MP3 (LAME)</option>
                <option value="flac">FLAC (Lossless)</option>
                <option value="midi">Standard MIDI (.mid)</option>
              </select>
            </label>

            <label className="space-y-1">
              <span className="text-[#9aa2b1]">Render Scope</span>
              <select value={scope} onChange={(e) => setScope(e.target.value as any)} className="w-full bg-[#0e1015] border border-[#2b3140] rounded p-1.5">
                <option value="arrangement">Entire Arrangement</option>
                <option value="selection">Loop Selection Region</option>
                <option value="stems">All Track Stems</option>
                <option value="mixer">Individual Mixer Channels</option>
              </select>
            </label>

            {format === 'wav' && (
              <label className="space-y-1">
                <span className="text-[#9aa2b1]">Bit Depth</span>
                <select value={bitDepth} onChange={(e) => setBitDepth(Number(e.target.value) as any)} className="w-full bg-[#0e1015] border border-[#2b3140] rounded p-1.5">
                  <option value={16}>16-bit PCM</option>
                  <option value={24}>24-bit PCM</option>
                  <option value={32}>32-bit IEEE Float</option>
                </select>
              </label>
            )}

            {format === 'mp3' && (
              <label className="space-y-1">
                <span className="text-[#9aa2b1]">MP3 Bitrate</span>
                <select value={mp3Bitrate} onChange={(e) => setMp3Bitrate(Number(e.target.value) as any)} className="w-full bg-[#0e1015] border border-[#2b3140] rounded p-1.5">
                  <option value={128}>128 kbps</option>
                  <option value={192}>192 kbps</option>
                  <option value={256}>256 kbps</option>
                  <option value={320}>320 kbps (HQ)</option>
                </select>
              </label>
            )}

            <label className="space-y-1">
              <span className="text-[#9aa2b1]">Sample Rate</span>
              <select value={sampleRate} onChange={(e) => setSampleRate(Number(e.target.value) as any)} className="w-full bg-[#0e1015] border border-[#2b3140] rounded p-1.5">
                <option value={44100}>44,100 Hz</option>
                <option value={48000}>48,000 Hz</option>
              </select>
            </label>

            <label className="space-y-1">
              <span className="text-[#9aa2b1]">Channels</span>
              <select value={channels} onChange={(e) => setChannels(e.target.value as any)} className="w-full bg-[#0e1015] border border-[#2b3140] rounded p-1.5">
                <option value="stereo">Stereo</option>
                <option value="mono">Mono</option>
              </select>
            </label>
          </div>

          <div className="flex items-center gap-4 pt-1">
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input type="checkbox" checked={normalize} onChange={(e) => setNormalize(e.target.checked)} className="accent-[#ff6b2b]" />
              <span>Normalize Peak (-0.2 dB)</span>
            </label>
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input type="checkbox" checked={dither} onChange={(e) => setDither(e.target.checked)} className="accent-[#ff6b2b]" />
              <span>TPDF Dithering</span>
            </label>
          </div>

          {(rendering || progressLabel) && (
            <div className="bg-[#0d0f14] border border-[#252a36] rounded p-2 space-y-1">
              <div className="flex justify-between text-[11px] text-[#9aa2b1]">
                <span>{progressLabel}</span>
                <span>{progress}%</span>
              </div>
              <div className="h-2 bg-[#1c202a] rounded overflow-hidden">
                <div className="h-full bg-[#10b981] transition-all" style={{ width: `${progress}%` }} />
              </div>
            </div>
          )}
        </div>

        <div className="p-3 bg-[#12141b] border-t border-[#262b38] flex justify-end gap-2">
          <button onClick={() => setActiveModal(null)} disabled={rendering} className="daw-toolbar-btn">
            Cancel
          </button>
          <button
            onClick={handleExport}
            disabled={rendering}
            className="px-4 py-1.5 rounded bg-[#10b981] hover:bg-[#059669] text-[#05120d] font-bold text-xs cursor-pointer disabled:opacity-50"
          >
            {rendering ? 'Rendering...' : 'Render & Export'}
          </button>
        </div>
      </div>
    </div>
  );
};
