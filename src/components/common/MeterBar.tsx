import React from 'react';
import type { MeterLevels } from '@shared/types';
import { linearToDb } from '@/utils/audioUtils';

interface MeterBarProps {
  levels?: MeterLevels;
  height?: number;
  width?: number;
}

export const MeterBar: React.FC<MeterBarProps> = ({ levels, height = 110, width = 12 }) => {
  const peakL = levels?.peakL ?? 0;
  const peakR = levels?.peakR ?? 0;
  const rmsL = levels?.rmsL ?? 0;
  const rmsR = levels?.rmsR ?? 0;

  const toPct = (lin: number) => {
    const db = linearToDb(lin);
    return Math.max(0, Math.min(100, ((db + 60) / 60) * 100));
  };

  const pctL = toPct(peakL);
  const pctR = toPct(peakR);
  const rmsPctL = toPct(rmsL);
  const rmsPctR = toPct(rmsR);

  return (
    <div className="flex items-end gap-[2px] bg-[#0b0c0f] p-[2px] rounded border border-[#242833]" style={{ height }}>
      {[
        { peak: pctL, rms: rmsPctL },
        { peak: pctR, rms: rmsPctR },
      ].map((ch, idx) => (
        <div key={idx} className="relative h-full bg-[#151820] rounded-sm overflow-hidden" style={{ width: Math.max(4, Math.floor((width - 6) / 2)) }}>
          <div
            className="absolute bottom-0 left-0 right-0 transition-[height] duration-75"
            style={{
              height: `${ch.peak}%`,
              background: 'linear-gradient(to top, #10b981 0%, #eab308 72%, #ef4444 95%)',
              opacity: 0.45,
            }}
          />
          <div
            className="absolute bottom-0 left-0 right-0 transition-[height] duration-75"
            style={{
              height: `${ch.rms}%`,
              background: 'linear-gradient(to top, #10b981 0%, #f59e0b 75%, #ef4444 96%)',
            }}
          />
        </div>
      ))}
    </div>
  );
};
