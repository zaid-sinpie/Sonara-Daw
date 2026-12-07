/**
 * Sample decoding, AIFF fallback parser, transient detection, and reverse buffer utilities.
 */
export class SampleDecoder {
  private cache = new Map<string, AudioBuffer>();

  getCached(path: string): AudioBuffer | undefined {
    return this.cache.get(path);
  }

  setCached(path: string, buffer: AudioBuffer): void {
    this.cache.set(path, buffer);
  }

  clear(): void {
    this.cache.clear();
  }

  async decodeFromArrayBuffer(ctx: BaseAudioContext, arrayBuffer: ArrayBuffer, filePath?: string): Promise<AudioBuffer> {
    if (filePath && this.cache.has(filePath)) {
      return this.cache.get(filePath)!;
    }

    // Check if file is AIFF / AIFC (FORM header) because Chromium decodeAudioData doesn't decode AIFF natively
    const header = new Uint8Array(arrayBuffer.slice(0, 12));
    const magic = String.fromCharCode(header[0], header[1], header[2], header[3]);
    const formType = String.fromCharCode(header[8], header[9], header[10], header[11]);

    let decoded: AudioBuffer;
    if (magic === 'FORM' && (formType === 'AIFF' || formType === 'AIFC')) {
      decoded = this.decodeAiffPcm(ctx, arrayBuffer);
    } else {
      decoded = await ctx.decodeAudioData(arrayBuffer.slice(0));
    }

    if (filePath) {
      this.cache.set(filePath, decoded);
    }
    return decoded;
  }

  /**
   * Minimal PCM AIFF decoder (16-bit and 24-bit big-endian uncompressed PCM).
   */
  private decodeAiffPcm(ctx: BaseAudioContext, buffer: ArrayBuffer): AudioBuffer {
    const view = new DataView(buffer);
    let offset = 12;
    let channels = 1;
    let numFrames = 0;
    let bitDepth = 16;
    let sampleRate = 44100;
    let ssndOffset = 0;
    let ssndSize = 0;

    while (offset + 8 <= buffer.byteLength) {
      const chunkId = String.fromCharCode(
        view.getUint8(offset),
        view.getUint8(offset + 1),
        view.getUint8(offset + 2),
        view.getUint8(offset + 3)
      );
      const chunkSize = view.getUint32(offset + 4, false);
      const dataStart = offset + 8;

      if (chunkId === 'COMM' && dataStart + 18 <= buffer.byteLength) {
        channels = view.getUint16(dataStart, false);
        numFrames = view.getUint32(dataStart + 2, false);
        bitDepth = view.getUint16(dataStart + 6, false);
        // Parse 80-bit IEEE 754 extended float sample rate
        const exp = view.getUint16(dataStart + 8, false) & 0x7fff;
        const mantissa = view.getUint32(dataStart + 10, false);
        if (exp > 0) {
          sampleRate = Math.round(mantissa * Math.pow(2, exp - 16383 - 31));
        }
      } else if (chunkId === 'SSND') {
        const blockOffset = view.getUint32(dataStart, false);
        ssndOffset = dataStart + 8 + blockOffset;
        ssndSize = Math.max(0, chunkSize - 8 - blockOffset);
      }

      offset = dataStart + chunkSize + (chunkSize % 2);
    }

    if (!numFrames || !ssndOffset) {
      throw new Error('Unsupported or corrupted AIFF file');
    }

    const bytesPerSample = Math.max(1, Math.floor(bitDepth / 8));
    const availableFrames = Math.min(numFrames, Math.floor(ssndSize / (channels * bytesPerSample)));
    const audioBuffer = ctx.createBuffer(channels, availableFrames, sampleRate || 44100);

    let ptr = ssndOffset;
    for (let i = 0; i < availableFrames; i++) {
      for (let c = 0; c < channels; c++) {
        let val = 0;
        if (bitDepth === 16) {
          val = view.getInt16(ptr, false) / 32768;
          ptr += 2;
        } else if (bitDepth === 24) {
          const b0 = view.getUint8(ptr);
          const b1 = view.getUint8(ptr + 1);
          const b2 = view.getUint8(ptr + 2);
          let raw = (b0 << 16) | (b1 << 8) | b2;
          if (raw & 0x800000) raw |= ~0xffffff;
          val = raw / 8388608;
          ptr += 3;
        } else {
          val = view.getInt8(ptr) / 128;
          ptr += 1;
        }
        audioBuffer.getChannelData(c)[i] = val;
      }
    }
    return audioBuffer;
  }

  /**
   * Energy-flux transient detector returning normalized 0..1 slice markers.
   */
  detectTransients(buffer: AudioBuffer, sensitivity = 0.35, minSpacingSec = 0.08): number[] {
    const data = buffer.getChannelData(0);
    const sr = buffer.sampleRate;
    const hop = Math.floor(sr * 0.01); // 10ms analysis frame
    const energies: number[] = [];

    for (let i = 0; i < data.length; i += hop) {
      let sum = 0;
      const end = Math.min(data.length, i + hop);
      for (let j = i; j < end; j++) {
        sum += Math.abs(data[j]);
      }
      energies.push(sum / Math.max(1, end - i));
    }

    const maxEnergy = Math.max(0.0001, ...energies);
    const threshold = maxEnergy * (1 - sensitivity) * 0.45;
    const minHopGap = Math.max(1, Math.floor(minSpacingSec / 0.01));
    const slices: number[] = [0];
    let lastSliceIdx = -minHopGap;

    for (let i = 1; i < energies.length; i++) {
      const flux = energies[i] - energies[i - 1];
      if (flux > threshold && i - lastSliceIdx >= minHopGap) {
        slices.push((i * hop) / data.length);
        lastSliceIdx = i;
      }
    }
    return slices;
  }

  createReversedBuffer(ctx: BaseAudioContext, source: AudioBuffer): AudioBuffer {
    const rev = ctx.createBuffer(source.numberOfChannels, source.length, source.sampleRate);
    for (let ch = 0; ch < source.numberOfChannels; ch++) {
      const src = source.getChannelData(ch);
      const dst = rev.getChannelData(ch);
      for (let i = 0, j = src.length - 1; i < src.length; i++, j--) {
        dst[i] = src[j];
      }
    }
    return rev;
  }
}
