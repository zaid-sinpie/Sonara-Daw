import { describe, expect, it } from 'vitest';
import { encodeFlac, encodeMp3, encodeWav, linearToDb, dbToLinear } from '../src/utils/audioUtils';

function makeMockAudioBuffer(frames = 4096, sampleRate = 44100): AudioBuffer {
  const ch0 = new Float32Array(frames);
  const ch1 = new Float32Array(frames);
  for (let i = 0; i < frames; i++) {
    ch0[i] = Math.sin((2 * Math.PI * 440 * i) / sampleRate) * 0.5;
    ch1[i] = Math.cos((2 * Math.PI * 440 * i) / sampleRate) * 0.5;
  }
  return {
    sampleRate,
    length: frames,
    duration: frames / sampleRate,
    numberOfChannels: 2,
    getChannelData: (c: number) => (c === 0 ? ch0 : ch1),
  } as unknown as AudioBuffer;
}

describe('Audio Encoding (WAV, MP3, FLAC)', () => {
  it('converts between dB and linear gain accurately', () => {
    expect(dbToLinear(0)).toBeCloseTo(1, 5);
    expect(dbToLinear(-6)).toBeCloseTo(0.50118, 3);
    expect(linearToDb(1)).toBeCloseTo(0, 4);
  });

  it('encodes 16-bit, 24-bit, and 32-bit float WAV with valid RIFF headers', () => {
    const buf = makeMockAudioBuffer(1024, 48000);
    for (const bitDepth of [16, 24, 32] as const) {
      const wav = encodeWav(buf, { bitDepth, channels: 'stereo', dither: false });
      const view = new DataView(wav);
      const riff = String.fromCharCode(view.getUint8(0), view.getUint8(1), view.getUint8(2), view.getUint8(3));
      const wave = String.fromCharCode(view.getUint8(8), view.getUint8(9), view.getUint8(10), view.getUint8(11));
      expect(riff).toBe('RIFF');
      expect(wave).toBe('WAVE');
      expect(view.getUint16(20, true)).toBe(bitDepth === 32 ? 3 : 1);
      expect(view.getUint32(24, true)).toBe(48000);
      expect(view.getUint16(34, true)).toBe(bitDepth);
      expect(wav.byteLength).toBe(44 + 1024 * 2 * (bitDepth / 8));
    }
  });

  it('encodes valid FLAC stream starting with fLaC magic bytes', () => {
    const buf = makeMockAudioBuffer(4096, 44100);
    const flac = encodeFlac(buf, 'stereo');
    const bytes = new Uint8Array(flac);
    expect(String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3])).toBe('fLaC');
    expect(bytes[4]).toBe(0x80); // Last STREAMINFO metadata block
    expect(bytes[42]).toBe(0xff); // Frame sync byte 1
    expect(bytes[43]).toBe(0xf8); // Frame sync byte 2
  });

  it('encodes MP3 frames via LAME encoder', () => {
    const buf = makeMockAudioBuffer(8192, 44100);
    const mp3 = encodeMp3(buf, { bitrate: 320, channels: 'stereo' });
    expect(mp3.byteLength).toBeGreaterThan(500);
  });
});
