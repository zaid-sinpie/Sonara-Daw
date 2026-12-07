import React, { useEffect, useRef, useState } from 'react';
import { sonoraEngine } from '@/audio/AudioEngine';
import { useDawStore } from '@/store/useDawStore';
import { linearToDb } from '@/utils/audioUtils';

type VisMode = 'spectrum' | 'oscilloscope' | 'spectrogram' | 'stereoscope';

export const VisualizersPanel: React.FC = () => {
  const { meters } = useDawStore();
  const [mode, setMode] = useState<VisMode>('spectrum');
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    let raf = 0;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx2d = canvas.getContext('2d');
    if (!ctx2d) return;

    const timeData = new Float32Array(2048);
    const freqData = new Uint8Array(1024);

    const draw = () => {
      raf = requestAnimationFrame(draw);
      const analyser = sonoraEngine.getAnalyser();
      const w = canvas.width;
      const h = canvas.height;

      if (mode !== 'spectrogram') {
        ctx2d.fillStyle = '#0b0d12';
        ctx2d.fillRect(0, 0, w, h);
      }

      if (!analyser) return;

      if (mode === 'oscilloscope') {
        analyser.getFloatTimeDomainData(timeData);
        ctx2d.strokeStyle = '#22d3ee';
        ctx2d.lineWidth = 1.8;
        ctx2d.beginPath();
        for (let i = 0; i < timeData.length; i++) {
          const x = (i / timeData.length) * w;
          const y = h / 2 - timeData[i] * (h * 0.42);
          if (i === 0) ctx2d.moveTo(x, y);
          else ctx2d.lineTo(x, y);
        }
        ctx2d.stroke();
      } else if (mode === 'spectrum') {
        analyser.getByteFrequencyData(freqData);
        const bars = 96;
        const barW = w / bars;
        for (let i = 0; i < bars; i++) {
          const bin = Math.floor(Math.pow(i / bars, 1.8) * (freqData.length * 0.65));
          const val = freqData[bin] / 255;
          const barH = val * h;
          ctx2d.fillStyle = val > 0.78 ? '#ff6b2b' : '#10b981';
          ctx2d.fillRect(i * barW + 1, h - barH, Math.max(1, barW - 2), barH);
        }
      } else if (mode === 'spectrogram') {
        analyser.getByteFrequencyData(freqData);
        const img = ctx2d.getImageData(2, 0, w - 2, h);
        ctx2d.putImageData(img, 0, 0);
        for (let y = 0; y < h; y++) {
          const bin = Math.floor(((h - 1 - y) / h) * (freqData.length * 0.5));
          const v = freqData[bin];
          ctx2d.fillStyle = `rgb(${v}, ${Math.min(255, v * 0.6)}, ${Math.max(20, 255 - v)})`;
          ctx2d.fillRect(w - 2, y, 2, 1);
        }
      } else if (mode === 'stereoscope') {
        analyser.getFloatTimeDomainData(timeData);
        ctx2d.strokeStyle = '#252a36';
        ctx2d.beginPath();
        ctx2d.moveTo(w / 2, 0);
        ctx2d.lineTo(w / 2, h);
        ctx2d.moveTo(0, h / 2);
        ctx2d.lineTo(w, h / 2);
        ctx2d.stroke();

        ctx2d.fillStyle = '#a855f7';
        for (let i = 0; i < timeData.length - 1; i += 2) {
          const l = timeData[i];
          const r = timeData[i + 1];
          const x = w / 2 + (l - r) * w * 0.35;
          const y = h / 2 - (l + r) * h * 0.35;
          ctx2d.fillRect(x, y, 2, 2);
        }
      }
    };

    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [mode]);

  const m = meters.master;
  const peakDb = m ? linearToDb(Math.max(m.peakL, m.peakR)).toFixed(1) : '-96.0';
  const rmsDb = m ? linearToDb(Math.max(m.rmsL, m.rmsR)).toFixed(1) : '-96.0';
  const approxLufs = m ? (linearToDb((m.rmsL + m.rmsR) * 0.5) - 0.7).toFixed(1) : '-96.0';

  return (
    <div className="h-full flex flex-col bg-[#111318] border-l border-[#252a34] p-2 gap-2">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1">
          {(['spectrum', 'oscilloscope', 'spectrogram', 'stereoscope'] as const).map((mKey) => (
            <button
              key={mKey}
              onClick={() => setMode(mKey)}
              className={`daw-toolbar-btn text-[10px] capitalize ${mode === mKey ? 'active' : ''}`}
            >
              {mKey}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-3 text-[10px] font-mono text-[#9aa2b1] tabular-nums">
          <span>Peak: <b className="text-[#ff8c5a]">{peakDb} dB</b></span>
          <span>RMS: <b className="text-[#10b981]">{rmsDb} dB</b></span>
          <span>Loudness: <b className="text-[#22d3ee]">{approxLufs} LUFS</b></span>
        </div>
      </div>

      <canvas ref={canvasRef} width={520} height={150} className="w-full flex-1 rounded border border-[#242936] bg-[#0b0d12]" />
    </div>
  );
};
