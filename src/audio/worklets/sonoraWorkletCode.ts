/**
 * AudioWorklet processor source code loaded as a Blob URL so it operates
 * identically in Vite dev server and packaged Electron ASAR bundles without
 * blocking the UI thread.
 */
export const SONORA_WORKLET_CODE = `
class SonoraMasterProcessor extends AudioWorkletProcessor {
  static get parameterDescriptors() {
    return [
      { name: 'ceiling', defaultValue: 0.96, minValue: 0.1, maxValue: 1.0, automationRate: 'k-rate' },
      { name: 'enabled', defaultValue: 1, minValue: 0, maxValue: 1, automationRate: 'k-rate' },
    ];
  }

  constructor() {
    super();
    this._env = 0;
    this._peakL = 0;
    this._peakR = 0;
    this._sumSqL = 0;
    this._sumSqR = 0;
    this._count = 0;
    this._clip = false;
  }

  process(inputs, outputs, parameters) {
    const input = inputs[0];
    const output = outputs[0];
    if (!input || input.length === 0) return true;

    const inL = input[0];
    const inR = input.length > 1 ? input[1] : input[0];
    const outL = output[0];
    const outR = output.length > 1 ? output[1] : output[0];
    const ceiling = parameters.ceiling[0];
    const enabled = parameters.enabled[0] > 0.5;
    const releaseCoeff = Math.exp(-1 / (sampleRate * 0.08));

    for (let i = 0; i < inL.length; i++) {
      let l = inL[i];
      let r = inR[i];

      if (enabled) {
        const absMax = Math.max(Math.abs(l), Math.abs(r));
        if (absMax > this._env) {
          this._env = absMax;
        } else {
          this._env = this._env * releaseCoeff + absMax * (1 - releaseCoeff);
        }
        const gain = this._env > ceiling ? ceiling / Math.max(1e-6, this._env) : 1.0;
        l = Math.max(-ceiling, Math.min(ceiling, l * gain));
        r = Math.max(-ceiling, Math.min(ceiling, r * gain));
      }

      outL[i] = l;
      if (outR !== outL) outR[i] = r;

      const al = Math.abs(l);
      const ar = Math.abs(r);
      if (al > this._peakL) this._peakL = al;
      if (ar > this._peakR) this._peakR = ar;
      if (al >= 0.995 || ar >= 0.995) this._clip = true;
      this._sumSqL += l * l;
      this._sumSqR += r * r;
      this._count++;
    }

    if (this._count >= 2048) {
      const rmsL = Math.sqrt(this._sumSqL / this._count);
      const rmsR = Math.sqrt(this._sumSqR / this._count);
      this.port.postMessage({
        type: 'meter',
        peakL: this._peakL,
        peakR: this._peakR,
        rmsL,
        rmsR,
        clipping: this._clip,
      });
      this._peakL = 0;
      this._peakR = 0;
      this._sumSqL = 0;
      this._sumSqR = 0;
      this._count = 0;
      this._clip = false;
    }

    return true;
  }
}

class SonoraBitcrusherProcessor extends AudioWorkletProcessor {
  static get parameterDescriptors() {
    return [
      { name: 'bits', defaultValue: 8, minValue: 2, maxValue: 16, automationRate: 'k-rate' },
      { name: 'downsample', defaultValue: 4, minValue: 1, maxValue: 32, automationRate: 'k-rate' },
    ];
  }

  constructor() {
    super();
    this._phase = 0;
    this._lastL = 0;
    this._lastR = 0;
  }

  process(inputs, outputs, parameters) {
    const input = inputs[0];
    const output = outputs[0];
    if (!input || input.length === 0) return true;

    const inL = input[0];
    const inR = input.length > 1 ? input[1] : input[0];
    const outL = output[0];
    const outR = output.length > 1 ? output[1] : output[0];

    const bits = Math.round(parameters.bits[0]);
    const step = Math.pow(0.5, bits - 1);
    const downsample = Math.max(1, Math.round(parameters.downsample[0]));

    for (let i = 0; i < inL.length; i++) {
      this._phase++;
      if (this._phase >= downsample) {
        this._phase = 0;
        this._lastL = step * Math.round(inL[i] / step);
        this._lastR = step * Math.round(inR[i] / step);
      }
      outL[i] = this._lastL;
      if (outR !== outL) outR[i] = this._lastR;
    }
    return true;
  }
}

class SonoraNoiseGateProcessor extends AudioWorkletProcessor {
  static get parameterDescriptors() {
    return [
      { name: 'thresholdDb', defaultValue: -42, minValue: -80, maxValue: 0, automationRate: 'k-rate' },
      { name: 'attack', defaultValue: 0.005, minValue: 0.001, maxValue: 0.1, automationRate: 'k-rate' },
      { name: 'release', defaultValue: 0.12, minValue: 0.01, maxValue: 1.0, automationRate: 'k-rate' },
    ];
  }

  constructor() {
    super();
    this._env = 0;
    this._gain = 1;
  }

  process(inputs, outputs, parameters) {
    const input = inputs[0];
    const output = outputs[0];
    if (!input || input.length === 0) return true;

    const inL = input[0];
    const inR = input.length > 1 ? input[1] : input[0];
    const outL = output[0];
    const outR = output.length > 1 ? output[1] : output[0];

    const threshLin = Math.pow(10, parameters.thresholdDb[0] / 20);
    const attCoeff = Math.exp(-1 / (sampleRate * Math.max(0.001, parameters.attack[0])));
    const relCoeff = Math.exp(-1 / (sampleRate * Math.max(0.005, parameters.release[0])));

    for (let i = 0; i < inL.length; i++) {
      const level = Math.max(Math.abs(inL[i]), Math.abs(inR[i]));
      this._env = level > this._env ? level * 0.2 + this._env * 0.8 : this._env * 0.995 + level * 0.005;
      const targetGain = this._env >= threshLin ? 1.0 : 0.0;
      const coeff = targetGain > this._gain ? attCoeff : relCoeff;
      this._gain = this._gain * coeff + targetGain * (1 - coeff);
      outL[i] = inL[i] * this._gain;
      if (outR !== outL) outR[i] = inR[i] * this._gain;
    }
    return true;
  }
}

registerProcessor('sonora-master-processor', SonoraMasterProcessor);
registerProcessor('sonora-bitcrusher-processor', SonoraBitcrusherProcessor);
registerProcessor('sonora-noisegate-processor', SonoraNoiseGateProcessor);
`;
