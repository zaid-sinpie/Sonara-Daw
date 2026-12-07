import type { MidiNote } from '@shared/types';

export interface ParsedMidiFile {
  bpm: number;
  ticksPerBeat: number;
  tracks: Array<{ name: string; notes: MidiNote[] }>;
}

function readVarLen(view: DataView, pos: { offset: number }): number {
  let val = 0;
  while (pos.offset < view.byteLength) {
    const b = view.getUint8(pos.offset++);
    val = (val << 7) | (b & 0x7f);
    if ((b & 0x80) === 0) break;
  }
  return val;
}

function writeVarLen(value: number): number[] {
  let buffer = value & 0x7f;
  const out: number[] = [];
  while ((value >>= 7) > 0) {
    buffer <<= 8;
    buffer |= (value & 0x7f) | 0x80;
  }
  while (true) {
    out.push(buffer & 0xff);
    if (buffer & 0x80) buffer >>= 8;
    else break;
  }
  return out;
}

export function parseMidiFile(arrayBuffer: ArrayBuffer): ParsedMidiFile {
  const view = new DataView(arrayBuffer);
  const magic = String.fromCharCode(view.getUint8(0), view.getUint8(1), view.getUint8(2), view.getUint8(3));
  if (magic !== 'MThd') {
    throw new Error('Invalid Standard MIDI File (missing MThd header)');
  }

  const headerLen = view.getUint32(4, false);
  const numTracks = view.getUint16(10, false);
  const ticksPerBeat = view.getUint16(12, false) || 480;
  let offset = 8 + headerLen;
  let bpm = 120;
  const tracks: Array<{ name: string; notes: MidiNote[] }> = [];

  for (let t = 0; t < numTracks && offset + 8 <= view.byteLength; t++) {
    const chunkId = String.fromCharCode(
      view.getUint8(offset),
      view.getUint8(offset + 1),
      view.getUint8(offset + 2),
      view.getUint8(offset + 3)
    );
    const chunkLen = view.getUint32(offset + 4, false);
    const trackEnd = Math.min(view.byteLength, offset + 8 + chunkLen);
    offset += 8;
    if (chunkId !== 'MTrk') {
      offset = trackEnd;
      continue;
    }

    const pos = { offset };
    let tick = 0;
    let runningStatus = 0;
    let trackName = `Track ${t + 1}`;
    const activeNotes = new Map<number, { startTick: number; velocity: number }>();
    const notes: MidiNote[] = [];

    while (pos.offset < trackEnd) {
      const delta = readVarLen(view, pos);
      tick += delta;
      if (pos.offset >= trackEnd) break;

      let status = view.getUint8(pos.offset);
      if (status < 0x80) {
        status = runningStatus;
      } else {
        pos.offset++;
        if (status < 0xf0) runningStatus = status;
      }

      if (status === 0xff) {
        const metaType = view.getUint8(pos.offset++);
        const len = readVarLen(view, pos);
        if (metaType === 0x51 && len === 3 && pos.offset + 3 <= trackEnd) {
          const mpqn =
            (view.getUint8(pos.offset) << 16) |
            (view.getUint8(pos.offset + 1) << 8) |
            view.getUint8(pos.offset + 2);
          if (mpqn > 0) bpm = Math.round((60_000_000 / mpqn) * 100) / 100;
        } else if (metaType === 0x03 && pos.offset + len <= trackEnd) {
          const bytes = new Uint8Array(arrayBuffer, pos.offset, len);
          trackName = new TextDecoder().decode(bytes);
        }
        pos.offset += len;
      } else if (status === 0xf0 || status === 0xf7) {
        const len = readVarLen(view, pos);
        pos.offset += len;
      } else {
        const cmd = status & 0xf0;
        const d1 = view.getUint8(pos.offset++);
        const d2 = cmd !== 0xc0 && cmd !== 0xd0 ? view.getUint8(pos.offset++) : 0;

        if (cmd === 0x90 && d2 > 0) {
          activeNotes.set(d1, { startTick: tick, velocity: d2 });
        } else if (cmd === 0x80 || (cmd === 0x90 && d2 === 0)) {
          const started = activeNotes.get(d1);
          if (started) {
            const durTicks = Math.max(ticksPerBeat / 16, tick - started.startTick);
            notes.push({
              id: `mid-${t}-${notes.length}-${d1}`,
              pitch: d1,
              startBeat: started.startTick / ticksPerBeat,
              durationBeats: durTicks / ticksPerBeat,
              velocity: started.velocity,
            });
            activeNotes.delete(d1);
          }
        }
      }
    }

    if (notes.length > 0) {
      tracks.push({ name: trackName, notes });
    }
    offset = trackEnd;
  }

  return { bpm, ticksPerBeat, tracks };
}

export function exportMidiFile(notes: MidiNote[], bpm = 120): ArrayBuffer {
  const ticksPerBeat = 480;
  const mpqn = Math.round(60_000_000 / Math.max(20, bpm));

  interface MidiEvent {
    tick: number;
    bytes: number[];
  }

  const events: MidiEvent[] = [
    {
      tick: 0,
      bytes: [0xff, 0x51, 0x03, (mpqn >> 16) & 0xff, (mpqn >> 8) & 0xff, mpqn & 0xff],
    },
  ];

  for (const n of notes) {
    const startTick = Math.max(0, Math.round(n.startBeat * ticksPerBeat));
    const endTick = Math.max(startTick + 1, Math.round((n.startBeat + n.durationBeats) * ticksPerBeat));
    const vel = Math.max(1, Math.min(127, Math.round(n.velocity)));
    const pitch = Math.max(0, Math.min(127, Math.round(n.pitch)));
    events.push({ tick: startTick, bytes: [0x90, pitch, vel] });
    events.push({ tick: endTick, bytes: [0x80, pitch, 0] });
  }

  events.sort((a, b) => a.tick - b.tick);

  const trackBytes: number[] = [];
  let prevTick = 0;
  for (const ev of events) {
    const delta = Math.max(0, ev.tick - prevTick);
    prevTick = ev.tick;
    trackBytes.push(...writeVarLen(delta), ...ev.bytes);
  }
  // End of track
  trackBytes.push(0x00, 0xff, 0x2f, 0x00);

  const out = new Uint8Array(14 + 8 + trackBytes.length);
  const view = new DataView(out.buffer);
  // MThd
  out.set([0x4d, 0x54, 0x68, 0x64], 0);
  view.setUint32(4, 6, false);
  view.setUint16(8, 0, false); // Format 0
  view.setUint16(10, 1, false); // 1 track
  view.setUint16(12, ticksPerBeat, false);
  // MTrk
  out.set([0x4d, 0x54, 0x72, 0x6b], 14);
  view.setUint32(18, trackBytes.length, false);
  out.set(trackBytes, 22);
  return out.buffer;
}
