import React from 'react';
import { AlertTriangle, Cpu } from 'lucide-react';
import { useDawStore } from '@/store/useDawStore';
import { sonoraEngine } from '@/audio/AudioEngine';

export const StatusBar: React.FC = () => {
  const { statusMessage, project, bufferSize, missingSamples, setActiveModal } = useDawStore();
  const status = sonoraEngine.getStatus();

  return (
    <footer className="h-6 bg-[#0d0e12] border-t border-[#232834] px-3 flex items-center justify-between text-[10px] text-[#9aa2b1]">
      <div className="flex items-center gap-3 truncate">
        <span className="flex items-center gap-1 text-[#10b981]">
          <span className="w-1.5 h-1.5 rounded-full bg-[#10b981]" />
          {status.workletsActive ? 'AudioWorklet DSP' : 'WebAudio DSP'}
        </span>
        <span className="text-[#cfd4de] truncate">{statusMessage}</span>
        {missingSamples.length > 0 && (
          <button
            onClick={() => setActiveModal('settings')}
            className="flex items-center gap-1 text-[#f59e0b] hover:underline cursor-pointer"
          >
            <AlertTriangle className="w-3 h-3" /> {missingSamples.length} Missing Sample(s)
          </button>
        )}
      </div>

      <div className="flex items-center gap-4 tabular-nums">
        <span className="flex items-center gap-1">
          <Cpu className="w-3 h-3 text-[#656d7c]" />
          {project.sampleRate} Hz / {bufferSize} smp
        </span>
        <span>Tracks: {project.tracks.length}</span>
        <span>Clips: {project.clips.length}</span>
        <span>Patterns: {project.patterns.length}</span>
      </div>
    </footer>
  );
};
