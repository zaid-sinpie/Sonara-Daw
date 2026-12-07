import React, { useState } from 'react';
import { Sparkles, X } from 'lucide-react';
import { useDawStore } from '@/store/useDawStore';
import { aiAssistant } from '@/audio/dsp/AiAssistant';
import { NOTE_NAMES } from '@/utils/musicTheory';

export const AiAssistantModal: React.FC = () => {
  const {
    activeModal,
    setActiveModal,
    project,
    selectedPatternChannelId,
    replaceChannelNotes,
    togglePanel,
    showPianoRoll,
    setStatus,
  } = useDawStore();

  const [prompt, setPrompt] = useState('Aggressive dark drift phonk cowbell melody');
  const [rootIdx, setRootIdx] = useState(0);
  const [bars, setBars] = useState(2);
  const [report, setReport] = useState<ReturnType<typeof aiAssistant.analyzeProjectMix> | null>(null);

  if (activeModal !== 'ai') return null;

  const handleGenerateMelody = () => {
    const res = aiAssistant.generateMelodyFromPrompt(prompt, 60 + rootIdx, bars);
    replaceChannelNotes(selectedPatternChannelId, res.notes);
    if (!showPianoRoll) togglePanel('showPianoRoll');
    setStatus(res.description);
    setActiveModal(null);
  };

  const handleGenerateChords = () => {
    const notes = aiAssistant.generateChordProgression(48 + rootIdx, 'Minor');
    replaceChannelNotes(selectedPatternChannelId, notes);
    if (!showPianoRoll) togglePanel('showPianoRoll');
    setStatus(`Generated 4-bar minor chord progression in ${NOTE_NAMES[rootIdx]}`);
    setActiveModal(null);
  };

  return (
    <div className="fixed inset-0 bg-black/65 flex items-center justify-center z-50">
      <div className="w-[480px] bg-[#161922] border border-[#323848] rounded-lg shadow-2xl overflow-hidden">
        <div className="h-10 bg-[#1c202b] border-b border-[#2b3140] px-4 flex items-center justify-between">
          <span className="font-bold text-sm text-[#e6e8ec] flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#a855f7]" /> SONORA AI Music Assistant (Offline Module)
          </span>
          <button onClick={() => setActiveModal(null)} className="text-[#9aa2b1] hover:text-white">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-3 text-xs">
          <p className="text-[11px] text-[#9aa2b1]">
            Optional offline music-theory & mix analysis module. Generates MIDI patterns directly into your selected Channel Rack instrument without external API dependencies.
          </p>

          <label className="block space-y-1">
            <span className="text-[#9aa2b1]">Describe Melody / Bassline / Vibe</span>
            <input
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              className="w-full bg-[#0e1015] border border-[#2b3140] rounded p-2 text-[#e6e8ec]"
            />
          </label>

          <div className="grid grid-cols-2 gap-3">
            <label className="space-y-1">
              <span className="text-[#9aa2b1]">Root Key</span>
              <select value={rootIdx} onChange={(e) => setRootIdx(Number(e.target.value))} className="w-full bg-[#0e1015] border border-[#2b3140] rounded p-1.5">
                {NOTE_NAMES.map((n, i) => <option key={n} value={i}>{n}</option>)}
              </select>
            </label>
            <label className="space-y-1">
              <span className="text-[#9aa2b1]">Length (Bars)</span>
              <select value={bars} onChange={(e) => setBars(Number(e.target.value))} className="w-full bg-[#0e1015] border border-[#2b3140] rounded p-1.5">
                <option value={1}>1 Bar</option>
                <option value={2}>2 Bars</option>
                <option value={4}>4 Bars</option>
              </select>
            </label>
          </div>

          <div className="flex items-center gap-2">
            <button onClick={handleGenerateMelody} className="flex-1 py-2 rounded bg-[#a855f7] hover:bg-[#9333ea] text-white font-semibold cursor-pointer">
              Generate MIDI Melody
            </button>
            <button onClick={handleGenerateChords} className="flex-1 py-2 rounded bg-[#242936] hover:bg-[#31384a] text-[#e6e8ec] font-semibold cursor-pointer">
              Generate Chord Progression
            </button>
          </div>

          <div className="pt-2 border-t border-[#252a36] space-y-2">
            <button
              onClick={() => setReport(aiAssistant.analyzeProjectMix(project))}
              className="daw-toolbar-btn text-[#22d3ee]"
            >
              Analyze Project Key, BPM & Mix Balance
            </button>
            {report && (
              <div className="bg-[#0d0f14] border border-[#252a36] rounded p-2.5 space-y-1 text-[11px]">
                <div>Detected Key: <b className="text-[#ff8c5a]">{report.detectedKey}</b> • Tempo: <b>{report.estimatedBpm} BPM</b></div>
                <ul className="list-disc pl-4 text-[#9aa2b1] space-y-0.5">
                  {report.suggestions.map((s, idx) => <li key={idx}>{s}</li>)}
                </ul>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
