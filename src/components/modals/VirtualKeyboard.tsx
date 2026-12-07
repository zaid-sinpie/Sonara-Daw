import React, { useEffect, useState } from 'react';
import { Keyboard, X } from 'lucide-react';
import { useDawStore } from '@/store/useDawStore';
import { sonoraEngine } from '@/audio/AudioEngine';
import { midiToNoteName } from '@/utils/musicTheory';

export const VirtualKeyboard: React.FC = () => {
  const { project, selectedPatternChannelId, showVirtualKeyboard, togglePanel, isRecording, addMidiNote, playheadBeat } =
    useDawStore();
  const [octave, setOctave] = useState(4);
  const [midiInputs, setMidiInputs] = useState<string[]>([]);
  const [lastMidiEvent, setLastMidiEvent] = useState('None');

  const pattern = project.patterns.find((p) => p.id === project.activePatternId) ?? project.patterns[0];
  const channel = pattern?.channels.find((c) => c.id === selectedPatternChannelId) ?? pattern?.channels[0];

  const triggerPitch = (midi: number, velocity = 112) => {
    if (!channel) return;
    sonoraEngine.auditionNote(channel.instrument, channel.id, channel.mixerChannelId, midi + channel.pitch, velocity, 0.35);
    if (isRecording) {
      addMidiNote({ pitch: midi, startBeat: Math.round(playheadBeat * 4) / 4, durationBeats: 0.5, velocity });
    }
  };

  // Web MIDI API hardware detection & note input
  useEffect(() => {
    if (!navigator.requestMIDIAccess) return;
    let access: MIDIAccess | null = null;

    navigator
      .requestMIDIAccess()
      .then((midiAccess) => {
        access = midiAccess;
        const refresh = () => {
          const names: string[] = [];
          midiAccess.inputs.forEach((inp) => {
            names.push(inp.name || 'MIDI Input');
            inp.onmidimessage = (msg) => {
              const data = msg.data;
              if (!data || data.length < 3) return;
              const [status, d1, d2] = data;
              const cmd = status & 0xf0;
              if (cmd === 0x90 && d2 > 0) {
                setLastMidiEvent(`${midiToNoteName(d1)} (vel ${d2})`);
                triggerPitch(d1, d2);
              }
            };
          });
          setMidiInputs(names);
        };
        refresh();
        midiAccess.onstatechange = refresh;
      })
      .catch(() => {});

    return () => {
      if (access) {
        access.inputs.forEach((inp) => {
          inp.onmidimessage = null;
        });
      }
    };
  }, [channel?.id, isRecording, playheadBeat]);

  if (!showVirtualKeyboard) return null;

  const baseMidi = (octave + 1) * 12;
  const keys = Array.from({ length: 25 }, (_, i) => baseMidi + i);

  return (
    <div className="h-28 bg-[#12141a] border-t border-[#252a34] px-3 py-1.5 flex flex-col justify-between">
      <div className="flex items-center justify-between text-[10px] text-[#9aa2b1]">
        <div className="flex items-center gap-3">
          <span className="font-bold text-[#e6e8ec] flex items-center gap-1">
            <Keyboard className="w-3.5 h-3.5 text-[#ff6b2b]" /> Virtual & Hardware MIDI ({channel?.name})
          </span>
          <div className="flex items-center gap-1">
            <button onClick={() => setOctave((o) => Math.max(1, o - 1))} className="daw-toolbar-btn px-1.5 py-0.5">Oct -</button>
            <span className="font-mono text-[#e6e8ec] px-1">C{octave}</span>
            <button onClick={() => setOctave((o) => Math.min(7, o + 1))} className="daw-toolbar-btn px-1.5 py-0.5">Oct +</button>
          </div>
          <span>Hardware MIDI: {midiInputs.length ? midiInputs.join(', ') : 'None detected (using Virtual Keyboard)'}</span>
          <span>Last MIDI: <b className="text-[#22d3ee]">{lastMidiEvent}</b></span>
        </div>
        <button onClick={() => togglePanel('showVirtualKeyboard')} className="text-[#9aa2b1] hover:text-white">
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="flex-1 flex gap-0.5 mt-1">
        {keys.map((midi) => {
          const name = midiToNoteName(midi);
          const isSharp = name.includes('#');
          return (
            <button
              key={midi}
              onMouseDown={() => triggerPitch(midi)}
              className={`flex-1 rounded-b border text-[9px] flex items-end justify-center pb-1 cursor-pointer active:bg-[#ff6b2b] ${
                isSharp
                  ? 'bg-[#1a1e28] border-[#313847] text-[#9aa2b1] h-12'
                  : 'bg-[#d8dde8] border-[#7a8294] text-[#111318] font-semibold h-16'
              }`}
            >
              {name}
            </button>
          );
        })}
      </div>
    </div>
  );
};
