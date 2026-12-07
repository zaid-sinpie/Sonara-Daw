import { Mp3Encoder } from '@breezystack/lamejs';

export function dbToLinear(db: number): number {
  return Math.pow(10, db / 20);
}

export function linearToDb(lin: number): number {
  if (lin <= 0.00001) return -96;
  return 20 * Math.log10(lin);
}

export function extractWaveformPeaks(buffer: AudioBuffer, numBuckets = 240): number[] {
  const ch0 = buffer.getChannelData(0);
  const ch1 = buffer.numberOfChannels > 1 ? buffer.getChannelData(1) : ch0;
  const step = Math.max(1, Math.floor(ch0.length / numBuckets));
  const peaks: number[] = [];
  for (let i = 0; i < numBuckets; i++) {
    const start = i * step;
    const end = Math.min(ch0.length, start + step);
    let max = 0;
    for (let j = start; j < end; j++) {
      const v = Math.max(Math.abs(ch0[j]), Math.abs(ch1[j]));
      if (v > max) max = v;
    }
    peaks.push(max);
  }
  return peaks;
}

export function normalizeAudioBuffer(buffer: AudioBuffer, targetPeak = 0.98): AudioBuffer {
  let maxPeak = 0;
  for (let ch = 0; ch < buffer.numberOfChannels; ch++) {
    const data = buffer.getChannelData(ch);
    for (let i = 0; i < data.length; i++) {
      const a = Math.abs(data[i]);
      if (a > maxPeak) maxPeak = a;
    }
  }
  if (maxPeak > 0.0001) {
    const gain = targetPeak / maxPeak;
    for (let ch = 0; ch < buffer.numberOfChannels; ch++) {
      const data = buffer.getChannelData(ch);
      for (let i = 0; i < data.length; i++) {
        data[i] *= gain;
      }
    }
  }
  return buffer;
}

export function toMonoChannelData(buffer: AudioBuffer): Float32Array {
  const len = buffer.length;
  const out = new Float32Array(len);
  const channels = buffer.numberOfChannels;
  for (let ch = 0; ch < channels; ch++) {
    const data = buffer.getChannelData(ch);
    for (let i = 0; i < len; i++) {
      out[i] += data[i] / channels;
    }
  }
  return out;
}

export function encodeWav(
  buffer: AudioBuffer,
  options: { bitDepth: 16 | 24 | 32; channels: 'stereo' | 'mono'; dither?: boolean }
): ArrayBuffer {
  const numChannels = options.channels === 'mono' ? 1 : Math.min(2, buffer.numberOfChannels);
  const sampleRate = buffer.sampleRate;
  const numFrames = buffer.length;
  const bytesPerSample = options.bitDepth / 8;
  const blockAlign = numChannels * bytesPerSample;
  const dataSize = numFrames * blockAlign;
  const out = new ArrayBuffer(44 + dataSize);
  const view = new DataView(out);

  const writeStr = (offset: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(offset + i, s.charCodeAt(i));
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, options.bitDepth === 32 ? 3 : 1, true); // 3 = IEEE float, 1 = PCM
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * blockAlign, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, options.bitDepth, true);
  writeStr(36, 'data');
  view.setUint32(40, dataSize, true);

  const chData: Float32Array[] =
    numChannels === 1
      ? [toMonoChannelData(buffer)]
      : [buffer.getChannelData(0), buffer.numberOfChannels > 1 ? buffer.getChannelData(1) : buffer.getChannelData(0)];

  let offset = 44;
  for (let i = 0; i < numFrames; i++) {
    for (let c = 0; c < numChannels; c++) {
      let sample = Math.max(-1, Math.min(1, chData[c][i]));
      if (options.bitDepth === 32) {
        view.setFloat32(offset, sample, true);
        offset += 4;
      } else if (options.bitDepth === 24) {
        if (options.dither) sample += ((Math.random() - Math.random()) / 8388607);
        sample = Math.max(-1, Math.min(1, sample));
        const val = Math.round(sample * 8388607);
        view.setUint8(offset, val & 0xff);
        view.setUint8(offset + 1, (val >> 8) & 0xff);
        view.setUint8(offset + 2, (val >> 16) & 0xff);
        offset += 3;
      } else {
        if (options.dither) sample += ((Math.random() - Math.random()) / 32767);
        sample = Math.max(-1, Math.min(1, sample));
        view.setInt16(offset, Math.round(sample * 32767), true);
        offset += 2;
      }
    }
  }
  return out;
}

export function encodeMp3(
  buffer: AudioBuffer,
  options: { bitrate: 128 | 192 | 256 | 320; channels: 'stereo' | 'mono' }
): ArrayBuffer {
  const numChannels = options.channels === 'mono' ? 1 : 2;
  const encoder = new Mp3Encoder(numChannels, buffer.sampleRate, options.bitrate);
  const leftF = numChannels === 1 ? toMonoChannelData(buffer) : buffer.getChannelData(0);
  const rightF = numChannels === 2 ? (buffer.numberOfChannels > 1 ? buffer.getChannelData(1) : leftF) : null;

  const toInt16 = (f: Float32Array) => {
    const res = new Int16Array(f.length);
    for (let i = 0; i < f.length; i++) {
      const s = Math.max(-1, Math.min(1, f[i]));
      res[i] = Math.round(s * 32767);
    }
    return res;
  };

  const left = toInt16(leftF);
  const right = rightF ? toInt16(rightF) : undefined;
  const chunks: Uint8Array[] = [];
  const blockSize = 1152;
  for (let i = 0; i < left.length; i += blockSize) {
    const lChunk = left.subarray(i, i + blockSize);
    const rChunk = right ? right.subarray(i, i + blockSize) : undefined;
    const encoded = encoder.encodeBuffer(lChunk, rChunk);
    if (encoded.length > 0) chunks.push(encoded);
  }
  const flushed = encoder.flush();
  if (flushed.length > 0) chunks.push(flushed);

  const totalLen = chunks.reduce((acc, c) => acc + c.length, 0);
  const out = new Uint8Array(totalLen);
  let pos = 0;
  for (const c of chunks) {
    out.set(c, pos);
    pos += c.length;
  }
  return out.buffer;
}

// CRC helpers for spec-compliant FLAC frame headers and footers
function crc8(data: Uint8Array): number {
  let crc = 0;
  for (let i = 0; i < data.length; i++) {
    crc ^= data[i];
    for (let b = 0; b < 8; b++) {
      crc = crc & 0x80 ? ((crc << 1) ^ 0x07) & 0xff : (crc << 1) & 0xff;
    }
  }
  return crc;
}

function crc16(data: Uint8Array): number {
  let crc = 0;
  for (let i = 0; i < data.length; i++) {
    crc ^= data[i] << 8;
    for (let b = 0; b < 8; b++) {
      crc = crc & 0x8000 ? ((crc << 1) ^ 0x8005) & 0xffff : (crc << 1) & 0xffff;
    }
  }
  return crc;
}

function encodeUtf8Number(val: number): number[] {
  if (val < 0x80) return [val];
  if (val < 0x800) return [0xc0 | (val >> 6), 0x80 | (val & 0x3f)];
  if (val < 0x10000) return [0xe0 | (val >> 12), 0x80 | ((val >> 6) & 0x3f), 0x80 | (val & 0x3f)];
  return [
    0xf0 | (val >> 18),
    0x80 | ((val >> 12) & 0x3f),
    0x80 | ((val >> 6) & 0x3f),
    0x80 | (val & 0x3f),
  ];
}

/**
 * Spec-compliant lossless 16-bit FLAC encoder using verbatim subframes.
 * Produces valid .flac files playable in standard audio players without native bindings.
 */
export function encodeFlac(buffer: AudioBuffer, channelsMode: 'stereo' | 'mono'): ArrayBuffer {
  const numChannels = channelsMode === 'mono' ? 1 : Math.min(2, buffer.numberOfChannels);
  const sampleRate = buffer.sampleRate;
  const totalSamples = buffer.length;
  const blockSize = 4096;

  const chData: Float32Array[] =
    numChannels === 1
      ? [toMonoChannelData(buffer)]
      : [buffer.getChannelData(0), buffer.numberOfChannels > 1 ? buffer.getChannelData(1) : buffer.getChannelData(0)];

  const chunks: Uint8Array[] = [];
  // fLaC magic + STREAMINFO metadata block (34 bytes, last block flag 0x80)
  const header = new Uint8Array(42);
  header.set([0x66, 0x4c, 0x61, 0x43], 0); // 'fLaC'
  header[4] = 0x80; // Last-metadata-block = 1, type = 0 (STREAMINFO)
  header[5] = 0;
  header[6] = 0;
  header[7] = 34;
  // min block size (4096), max block size (4096)
  header[8] = (blockSize >> 8) & 0xff;
  header[9] = blockSize & 0xff;
  header[10] = (blockSize >> 8) & 0xff;
  header[11] = blockSize & 0xff;
  // min/max frame size = 0 (unknown) -> bytes 12..17 are 0
  // sampleRate (20 bits), channels-1 (3 bits), bps-1 (5 bits), totalSamples (36 bits) -> 8 bytes at 18..25
  const sr = sampleRate & 0xfffff;
  const chBits = (numChannels - 1) & 0x7;
  const bpsBits = 15; // 16-bit - 1
  header[18] = (sr >> 12) & 0xff;
  header[19] = (sr >> 4) & 0xff;
  header[20] = ((sr & 0xf) << 4) | (chBits << 1) | ((bpsBits >> 4) & 0x1);
  header[21] = ((bpsBits & 0xf) << 4) | Math.floor(totalSamples / 0x100000000);
  header[22] = (totalSamples >>> 24) & 0xff;
  header[23] = (totalSamples >>> 16) & 0xff;
  header[24] = (totalSamples >>> 8) & 0xff;
  header[25] = totalSamples & 0xff;
  chunks.push(header);

  let frameIndex = 0;
  for (let offset = 0; offset < totalSamples; offset += blockSize) {
    const n = Math.min(blockSize, totalSamples - offset);
    const frameNumberBytes = encodeUtf8Number(frameIndex++);
    const isStandardBlock = n === 4096;
    const headerBytes: number[] = [
      0xff,
      0xf8, // sync + fixed blocksize strategy
      isStandardBlock ? 0xc0 : 0x70, // block size code 1100 (4096) or 0111 (16-bit bs - 1 at end), sr=0 (from streaminfo)
      ((numChannels - 1) << 4) | (0x4 << 1), // independent channels + 16-bit sample size
      ...frameNumberBytes,
    ];
    if (!isStandardBlock) {
      const bsMinus1 = n - 1;
      headerBytes.push((bsMinus1 >> 8) & 0xff, bsMinus1 & 0xff);
    }
    const hdrArr = new Uint8Array(headerBytes);
    const hdrCrc = crc8(hdrArr);

    // Byte-aligned verbatim subframes: each subframe starts with 1-byte header:
    // 0b00000010 (zero-pad 0 + type VERBATIM 000001 + wasted 0) = 0x02
    const subframeBytes = 1 + n * 2;
    const frame = new Uint8Array(hdrArr.length + 1 + numChannels * subframeBytes + 2);
    frame.set(hdrArr, 0);
    frame[hdrArr.length] = hdrCrc;

    let pos = hdrArr.length + 1;
    for (let c = 0; c < numChannels; c++) {
      frame[pos++] = 0x02;
      const src = chData[c];
      for (let i = 0; i < n; i++) {
        const s = Math.max(-1, Math.min(1, src[offset + i]));
        const int16 = Math.round(s * 32767);
        frame[pos++] = (int16 >> 8) & 0xff;
        frame[pos++] = int16 & 0xff;
      }
    }

    const frameCrc = crc16(frame.subarray(0, pos));
    frame[pos++] = (frameCrc >> 8) & 0xff;
    frame[pos++] = frameCrc & 0xff;
    chunks.push(frame);
  }

  const totalLen = chunks.reduce((acc, c) => acc + c.length, 0);
  const out = new Uint8Array(totalLen);
  let ptr = 0;
  for (const c of chunks) {
    out.set(c, ptr);
    ptr += c.length;
  }
  return out.buffer;
}
