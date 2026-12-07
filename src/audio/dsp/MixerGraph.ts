import type { MeterLevels, MixerChannel } from '@shared/types';
import { buildEffectNode, type BuiltEffectNode } from './EffectsChain';

export interface MixerChannelNode {
  id: string;
  input: GainNode;
  fader: GainNode;
  panner: StereoPannerNode;
  analyserL: AnalyserNode;
  analyserR: AnalyserNode;
  splitter: ChannelSplitterNode;
  effectNodes: BuiltEffectNode[];
  sendGains: Map<string, GainNode>;
}

export class MixerGraph {
  private channels = new Map<string, MixerChannelNode>();
  private masterOutputNode: AudioNode | null = null;
  private masterWorklet: AudioWorkletNode | null = null;
  private masterAnalyser: AnalyserNode | null = null;
  private masterMeter: MeterLevels = { peakL: 0, peakR: 0, rmsL: 0, rmsR: 0, clipping: false };

  constructor(
    private ctx: BaseAudioContext,
    private workletsRegistered: boolean,
    private onMasterMeter?: (levels: MeterLevels) => void
  ) {}

  getMasterOutput(): AudioNode | null {
    return this.masterOutputNode;
  }

  getMasterAnalyser(): AnalyserNode | null {
    return this.masterAnalyser;
  }

  getChannelInput(channelId: string): AudioNode {
    const ch = this.channels.get(channelId);
    if (ch) return ch.input;
    const master = this.channels.get('master');
    if (master) return master.input;
    throw new Error(`MixerGraph not built; missing channel ${channelId}`);
  }

  rebuild(mixerChannels: MixerChannel[], destination: AudioNode): void {
    this.dispose();

    const anySolo = mixerChannels.some((c) => !c.isMaster && c.solo);

    // 1. Instantiate channel strips & effect chains
    for (const mc of mixerChannels) {
      const input = this.ctx.createGain();
      const fader = this.ctx.createGain();
      const panner = this.ctx.createStereoPanner();
      const splitter = this.ctx.createChannelSplitter(2);
      const analyserL = this.ctx.createAnalyser();
      const analyserR = this.ctx.createAnalyser();
      analyserL.fftSize = 256;
      analyserR.fftSize = 256;

      const isMuted = mc.mute || (!mc.isMaster && !mc.isSend && anySolo && !mc.solo);
      fader.gain.value = isMuted ? 0 : mc.volume;
      panner.pan.value = Math.max(-1, Math.min(1, mc.pan));

      const effectNodes: BuiltEffectNode[] = [];
      let head: AudioNode = input;
      for (const fx of mc.effects) {
        const built = buildEffectNode(this.ctx, fx, this.workletsRegistered);
        head.connect(built.input);
        head = built.output;
        effectNodes.push(built);
      }

      head.connect(fader);
      fader.connect(panner);
      panner.connect(splitter);
      splitter.connect(analyserL, 0);
      splitter.connect(analyserR, 1);

      this.channels.set(mc.id, {
        id: mc.id,
        input,
        fader,
        panner,
        analyserL,
        analyserR,
        splitter,
        effectNodes,
        sendGains: new Map(),
      });
    }

    // 2. Wire bus routing & sends
    for (const mc of mixerChannels) {
      const node = this.channels.get(mc.id)!;
      if (mc.isMaster) {
        const analyser = this.ctx.createAnalyser();
        analyser.fftSize = 2048;
        this.masterAnalyser = analyser;

        if (this.workletsRegistered && typeof AudioWorkletNode !== 'undefined') {
          const worklet = new AudioWorkletNode(this.ctx, 'sonora-master-processor');
          worklet.port.onmessage = (e) => {
            if (e.data?.type === 'meter') {
              this.masterMeter = {
                peakL: e.data.peakL,
                peakR: e.data.peakR,
                rmsL: e.data.rmsL,
                rmsR: e.data.rmsR,
                clipping: e.data.clipping,
              };
              this.onMasterMeter?.(this.masterMeter);
            }
          };
          node.panner.connect(worklet);
          worklet.connect(analyser);
          analyser.connect(destination);
          this.masterWorklet = worklet;
          this.masterOutputNode = worklet;
        } else {
          node.panner.connect(analyser);
          analyser.connect(destination);
          this.masterOutputNode = node.panner;
        }
      } else {
        const target = this.channels.get(mc.routeToId) ?? this.channels.get('master');
        if (target && target !== node) {
          node.panner.connect(target.input);
        }
        for (const send of mc.sends) {
          const sendTarget = this.channels.get(send.targetChannelId);
          if (sendTarget && send.amount > 0.001) {
            const sendGain = this.ctx.createGain();
            sendGain.gain.value = send.amount;
            node.panner.connect(sendGain);
            sendGain.connect(sendTarget.input);
            node.sendGains.set(send.targetChannelId, sendGain);
          }
        }
      }
    }
  }

  updateChannelGainPan(channelId: string, volume: number, pan: number, muted: boolean): void {
    const node = this.channels.get(channelId);
    if (!node) return;
    const now = this.ctx.currentTime;
    node.fader.gain.setTargetAtTime(muted ? 0 : volume, now, 0.01);
    node.panner.pan.setTargetAtTime(Math.max(-1, Math.min(1, pan)), now, 0.01);
  }

  readChannelMeters(): Record<string, MeterLevels> {
    const out: Record<string, MeterLevels> = {};
    const bufL = new Float32Array(256);
    const bufR = new Float32Array(256);

    for (const [id, node] of this.channels.entries()) {
      if (id === 'master' && this.masterWorklet) {
        out.master = this.masterMeter;
        continue;
      }
      node.analyserL.getFloatTimeDomainData(bufL);
      node.analyserR.getFloatTimeDomainData(bufR);
      let peakL = 0;
      let peakR = 0;
      let sumL = 0;
      let sumR = 0;
      for (let i = 0; i < bufL.length; i++) {
        const al = Math.abs(bufL[i]);
        const ar = Math.abs(bufR[i]);
        if (al > peakL) peakL = al;
        if (ar > peakR) peakR = ar;
        sumL += bufL[i] * bufL[i];
        sumR += bufR[i] * bufR[i];
      }
      out[id] = {
        peakL,
        peakR,
        rmsL: Math.sqrt(sumL / bufL.length),
        rmsR: Math.sqrt(sumR / bufR.length),
        clipping: peakL >= 0.995 || peakR >= 0.995,
      };
    }
    return out;
  }

  dispose(): void {
    for (const node of this.channels.values()) {
      for (const fx of node.effectNodes) fx.dispose();
      try { node.input.disconnect(); } catch {}
      try { node.panner.disconnect(); } catch {}
    }
    if (this.masterWorklet) {
      try { this.masterWorklet.disconnect(); } catch {}
      this.masterWorklet = null;
    }
    this.channels.clear();
  }
}
