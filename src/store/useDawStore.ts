import { create } from 'zustand';
import type {
  AutomationPoint,
  AutomationTarget,
  BufferSize,
  EffectInstance,
  EffectType,
  InstrumentParams,
  MeterLevels,
  MidiNote,
  MixerChannel,
  Pattern,
  PlaylistClip,
  PluginDescriptor,
  ProjectData,
  SampleLibraryEntry,
  SampleRate,
  ScaleType,
  SequencerChannel,
  ShortcutMap,
  StepCell,
  Track,
} from '@shared/types';
import { createBlankProject, createStarterTemplate, DEFAULT_SHORTCUTS, makeEmptySteps } from '@shared/presets';
import { createEffectInstance } from '@shared/effectDefinitions';
import { sonoraEngine } from '@/audio/AudioEngine';
import { quantizeBeat } from '@/utils/musicTheory';

const MAX_HISTORY = 60;

export interface DawState {
  project: ProjectData;
  currentFilePath: string | null;
  dirty: boolean;
  past: ProjectData[];
  future: ProjectData[];

  // Transport & playback
  isPlaying: boolean;
  playMode: 'song' | 'pattern';
  playheadBeat: number;
  isRecording: boolean;
  metronomeEnabled: boolean;
  countInBars: number;
  snapBeats: number; // 0 = off, 0.25 = 1/16, 0.5 = 1/8, 1 = 1/4
  zoomX: number; // pixels per beat
  selectedClipIds: string[];
  clipboardClips: PlaylistClip[];

  // Piano roll state
  selectedPatternChannelId: string;
  pianoRollScaleRoot: number;
  pianoRollScale: ScaleType;
  selectedNoteIds: string[];

  // UI panels & modals
  showBrowser: boolean;
  showSequencer: boolean;
  showPianoRoll: boolean;
  showMixer: boolean;
  showVisualizers: boolean;
  showVirtualKeyboard: boolean;
  activeModal: null | 'export' | 'settings' | 'templates' | 'ai' | 'plugins';
  openInstrumentTarget: { patternId: string; channelId: string } | null;
  openEffectsMixerId: string | null;
  browserWidth: number;
  bottomPanelHeight: number;

  // Library, hardware & metering
  samples: SampleLibraryEntry[];
  missingSamples: string[];
  meters: Record<string, MeterLevels>;
  shortcuts: ShortcutMap;
  bufferSize: BufferSize;
  vstScanNotice: string;
  scannedVstPlugins: PluginDescriptor[];
  statusMessage: string;

  // Core actions
  setStatus: (msg: string) => void;
  setProject: (project: ProjectData, filePath?: string | null) => void;
  newBlankProject: () => void;
  newFromTemplate: (templateId: string) => void;
  undo: () => void;
  redo: () => void;
  mutateProject: (fn: (draft: ProjectData) => void, recordHistory?: boolean, resyncMixer?: boolean) => void;

  // Transport
  togglePlay: (mode?: 'song' | 'pattern') => Promise<void>;
  stopPlayback: () => void;
  seekBeat: (beat: number) => void;
  setPlayheadFromEngine: (beat: number) => void;
  setMetersFromEngine: (meters: Record<string, MeterLevels>) => void;
  setBpm: (bpm: number) => void;
  setTimeSignature: (numerator: number, denominator: number) => void;
  toggleLoop: () => void;
  setLoopRegion: (startBeat: number, endBeat: number) => void;
  toggleMetronome: () => void;
  setCountInBars: (bars: number) => void;
  setSnapBeats: (snap: number) => void;
  setZoomX: (pxPerBeat: number) => void;

  // Tracks & Clips
  addTrack: (type: Track['type'], name?: string, parentGroupId?: string | null) => void;
  deleteTrack: (trackId: string) => void;
  moveTrack: (trackId: string, dir: -1 | 1) => void;
  toggleTrackFlag: (trackId: string, flag: 'mute' | 'solo' | 'recordArm' | 'inputMonitoring' | 'collapsed') => void;
  addClip: (clip: Omit<PlaylistClip, 'id'>) => string;
  updateClip: (clipId: string, patch: Partial<PlaylistClip>, commit?: boolean) => void;
  deleteSelectedClips: () => void;
  duplicateSelectedClips: () => void;
  splitClipAtPlayhead: (clipId?: string) => void;
  setSelectedClips: (ids: string[]) => void;
  copySelectedClips: () => void;
  pasteClipsAtPlayhead: () => void;

  // Step Sequencer & Patterns
  selectPattern: (patternId: string) => void;
  createPattern: (name?: string) => void;
  duplicateActivePattern: () => void;
  createPatternVariation: () => void;
  deleteActivePattern: () => void;
  renamePattern: (patternId: string, name: string, color?: string) => void;
  setPatternStepCount: (count: number) => void;
  setPatternSwing: (swing: number) => void;
  toggleStep: (channelId: string, stepIdx: number) => void;
  updateStepCell: (channelId: string, stepIdx: number, patch: Partial<StepCell>) => void;
  addSequencerChannel: (name: string, instrument: InstrumentParams, mixerChannelId?: string) => void;
  deleteSequencerChannel: (channelId: string) => void;
  updateSequencerChannel: (channelId: string, patch: Partial<SequencerChannel>) => void;
  setSelectedPatternChannel: (channelId: string) => void;
  addPatternToPlaylist: (patternId: string, trackId: string, startBeat: number) => void;

  // Piano Roll
  addMidiNote: (note: Omit<MidiNote, 'id'>) => void;
  updateMidiNote: (noteId: string, patch: Partial<MidiNote>) => void;
  deleteMidiNotes: (noteIds: string[]) => void;
  quantizePianoRoll: (gridBeats: number, strength?: number) => void;
  setPianoRollScale: (root: number, scale: ScaleType) => void;
  setSelectedNoteIds: (ids: string[]) => void;
  replaceChannelNotes: (channelId: string, notes: MidiNote[]) => void;

  // Mixer & Effects
  updateMixerChannel: (channelId: string, patch: Partial<MixerChannel>, resync?: boolean) => void;
  setMixerSend: (sourceId: string, targetId: string, amount: number) => void;
  addEffectToMixer: (channelId: string, type: EffectType) => void;
  removeEffectFromMixer: (channelId: string, effectId: string) => void;
  moveEffectInMixer: (channelId: string, effectId: string, dir: -1 | 1) => void;
  updateEffectParams: (channelId: string, effectId: string, patch: Partial<EffectInstance>) => void;

  // Automation
  createAutomationClip: (target: AutomationTarget, trackId?: string, startBeat?: number, durationBeats?: number) => void;
  upsertAutomationPoint: (clipId: string, point: AutomationPoint) => void;
  deleteAutomationPoint: (clipId: string, pointId: string) => void;

  // Recording & Sample Library
  toggleRecording: () => Promise<void>;
  loadSampleLibrary: () => Promise<void>;
  toggleSampleFavorite: (path: string) => Promise<void>;
  removeSampleFromLibrary: (path: string) => Promise<void>;
  checkMissingSamples: () => Promise<void>;
  relinkMissingSample: (oldPath: string, newPath: string) => void;

  // UI & Settings
  togglePanel: (panel: 'showBrowser' | 'showSequencer' | 'showPianoRoll' | 'showMixer' | 'showVisualizers' | 'showVirtualKeyboard') => void;
  setActiveModal: (modal: DawState['activeModal']) => void;
  setOpenInstrumentTarget: (target: DawState['openInstrumentTarget']) => void;
  setOpenEffectsMixerId: (id: string | null) => void;
  setPanelSize: (panel: 'browserWidth' | 'bottomPanelHeight', size: number) => void;
  setShortcuts: (map: ShortcutMap) => void;
  setSampleRateAndBuffer: (sr: SampleRate, buf: BufferSize) => Promise<void>;
  setVstScanResult: (plugins: PluginDescriptor[], notice: string) => void;
}

const initialProject = createBlankProject();

function cloneProject(p: ProjectData): ProjectData {
  return JSON.parse(JSON.stringify(p));
}

export const useDawStore = create<DawState>((set, get) => ({
  project: initialProject,
  currentFilePath: null,
  dirty: false,
  past: [],
  future: [],

  isPlaying: false,
  playMode: 'song',
  playheadBeat: 0,
  isRecording: false,
  metronomeEnabled: false,
  countInBars: 0,
  snapBeats: 0.25,
  zoomX: 48,
  selectedClipIds: [],
  clipboardClips: [],

  selectedPatternChannelId: initialProject.patterns[0]?.channels[0]?.id ?? 'seq-kick',
  pianoRollScaleRoot: 0, // C
  pianoRollScale: 'Minor',
  selectedNoteIds: [],

  showBrowser: true,
  showSequencer: true,
  showPianoRoll: false,
  showMixer: true,
  showVisualizers: false,
  showVirtualKeyboard: false,
  activeModal: null,
  openInstrumentTarget: null,
  openEffectsMixerId: 'ch-1',
  browserWidth: 260,
  bottomPanelHeight: 270,

  samples: [],
  missingSamples: [],
  meters: {},
  shortcuts: DEFAULT_SHORTCUTS,
  bufferSize: 256,
  vstScanNotice: '',
  scannedVstPlugins: [],
  statusMessage: 'SONORA Ready — Audio Engine Standby',

  setStatus: (statusMessage) => set({ statusMessage }),

  setProject: (project, filePath = null) => {
    set({
      project,
      currentFilePath: filePath,
      dirty: false,
      past: [],
      future: [],
      selectedClipIds: [],
      selectedNoteIds: [],
      selectedPatternChannelId: project.patterns[0]?.channels[0]?.id ?? 'seq-kick',
    });
    sonoraEngine.syncMixer(project);
    get().checkMissingSamples();
  },

  newBlankProject: () => {
    sonoraEngine.stop();
    const proj = createBlankProject();
    get().setProject(proj, null);
    set({ isPlaying: false, playheadBeat: 0, statusMessage: 'Created new blank project' });
  },

  newFromTemplate: (templateId) => {
    sonoraEngine.stop();
    const proj = createStarterTemplate(templateId);
    get().setProject(proj, null);
    set({ isPlaying: false, playheadBeat: 0, statusMessage: `Loaded template: ${proj.name}` });
  },

  mutateProject: (fn, recordHistory = true, resyncMixer = false) => {
    const state = get();
    const prev = state.project;
    const next = cloneProject(prev);
    fn(next);
    next.updatedAt = new Date().toISOString();

    const past = recordHistory ? [...state.past.slice(-(MAX_HISTORY - 1)), prev] : state.past;
    set({
      project: next,
      dirty: true,
      past,
      future: recordHistory ? [] : state.future,
    });
    if (resyncMixer) {
      sonoraEngine.syncMixer(next);
    }
  },

  undo: () => {
    const { past, project, future } = get();
    if (!past.length) return;
    const previous = past[past.length - 1];
    set({
      project: previous,
      past: past.slice(0, -1),
      future: [project, ...future],
      dirty: true,
      statusMessage: 'Undo',
    });
    sonoraEngine.syncMixer(previous);
  },

  redo: () => {
    const { past, project, future } = get();
    if (!future.length) return;
    const next = future[0];
    set({
      project: next,
      past: [...past, project],
      future: future.slice(1),
      dirty: true,
      statusMessage: 'Redo',
    });
    sonoraEngine.syncMixer(next);
  },

  togglePlay: async (mode) => {
    const state = get();
    const targetMode = mode ?? state.playMode;
    if (state.isPlaying && state.playMode === targetMode) {
      sonoraEngine.pause();
      set({ isPlaying: false, statusMessage: 'Paused' });
      return;
    }
    set({ playMode: targetMode, isPlaying: true, statusMessage: `Playing (${targetMode.toUpperCase()})` });
    await sonoraEngine.start(targetMode, state.playheadBeat);
  },

  stopPlayback: () => {
    sonoraEngine.stop();
    set({ isPlaying: false, playheadBeat: 0, statusMessage: 'Stopped' });
  },

  seekBeat: (beat) => {
    const clamped = Math.max(0, beat);
    sonoraEngine.seek(clamped);
    set({ playheadBeat: clamped });
  },

  setPlayheadFromEngine: (playheadBeat) => set({ playheadBeat }),
  setMetersFromEngine: (meters) => set({ meters }),

  setBpm: (bpm) =>
    get().mutateProject((p) => {
      p.bpm = Math.max(30, Math.min(300, Math.round(bpm * 10) / 10));
    }),

  setTimeSignature: (numerator, denominator) =>
    get().mutateProject((p) => {
      p.timeSignature = { numerator, denominator };
    }),

  toggleLoop: () =>
    get().mutateProject((p) => {
      p.loopEnabled = !p.loopEnabled;
    }, false),

  setLoopRegion: (startBeat, endBeat) =>
    get().mutateProject((p) => {
      p.loopStartBeat = Math.max(0, startBeat);
      p.loopEndBeat = Math.max(p.loopStartBeat + 1, endBeat);
    }),

  toggleMetronome: () => {
    const next = !get().metronomeEnabled;
    sonoraEngine.setMetronome(next, get().countInBars);
    set({ metronomeEnabled: next });
  },

  setCountInBars: (countInBars) => {
    sonoraEngine.setMetronome(get().metronomeEnabled, countInBars);
    set({ countInBars });
  },

  setSnapBeats: (snapBeats) => set({ snapBeats }),
  setZoomX: (zoomX) => set({ zoomX: Math.max(16, Math.min(180, zoomX)) }),

  addTrack: (type, name, parentGroupId = null) =>
    get().mutateProject((p) => {
      const idx = p.tracks.length + 1;
      const colors = ['#f97316', '#38bdf8', '#a855f7', '#10b981', '#eab308', '#ef4444', '#ec4899'];
      const id = `trk-${Date.now()}-${idx}`;
      const mixerId = p.mixerChannels[Math.min(p.mixerChannels.length - 3, idx)]?.id ?? 'ch-1';
      p.tracks.push({
        id,
        name: name ?? `${type === 'audio' ? 'Audio' : type === 'group' ? 'Group' : type === 'automation' ? 'Automation' : 'Instrument'} ${idx}`,
        type,
        color: colors[idx % colors.length],
        mixerChannelId: mixerId,
        parentGroupId,
        mute: false,
        solo: false,
        recordArm: false,
        inputMonitoring: false,
        height: 64,
      });
      p.selectedTrackId = id;
    }),

  deleteTrack: (trackId) =>
    get().mutateProject((p) => {
      if (p.tracks.length <= 1) return;
      p.tracks = p.tracks.filter((t) => t.id !== trackId);
      p.clips = p.clips.filter((c) => c.trackId !== trackId);
      if (p.selectedTrackId === trackId) p.selectedTrackId = p.tracks[0].id;
    }),

  moveTrack: (trackId, dir) =>
    get().mutateProject((p) => {
      const idx = p.tracks.findIndex((t) => t.id === trackId);
      const target = idx + dir;
      if (idx < 0 || target < 0 || target >= p.tracks.length) return;
      const [item] = p.tracks.splice(idx, 1);
      p.tracks.splice(target, 0, item);
    }),

  toggleTrackFlag: (trackId, flag) =>
    get().mutateProject((p) => {
      const t = p.tracks.find((tr) => tr.id === trackId);
      if (!t) return;
      if (flag === 'recordArm') {
        t.recordArm = !t.recordArm;
      } else {
        (t as any)[flag] = !(t as any)[flag];
      }
    }),

  addClip: (clip) => {
    const id = `clip-${Date.now()}-${Math.floor(Math.random() * 10000)}`;
    get().mutateProject((p) => {
      p.clips.push({ ...clip, id });
    });
    return id;
  },

  updateClip: (clipId, patch, commit = true) =>
    get().mutateProject(
      (p) => {
        const c = p.clips.find((cl) => cl.id === clipId);
        if (c) Object.assign(c, patch);
      },
      commit
    ),

  deleteSelectedClips: () => {
    const ids = new Set(get().selectedClipIds);
    if (!ids.size) return;
    get().mutateProject((p) => {
      p.clips = p.clips.filter((c) => !ids.has(c.id));
    });
    set({ selectedClipIds: [] });
  },

  duplicateSelectedClips: () => {
    const ids = new Set(get().selectedClipIds);
    if (!ids.size) return;
    const newIds: string[] = [];
    get().mutateProject((p) => {
      const toDup = p.clips.filter((c) => ids.has(c.id));
      for (const c of toDup) {
        const newId = `clip-${Date.now()}-${Math.floor(Math.random() * 10000)}`;
        p.clips.push({
          ...JSON.parse(JSON.stringify(c)),
          id: newId,
          startBeat: c.startBeat + c.durationBeats,
        });
        newIds.push(newId);
      }
    });
    set({ selectedClipIds: newIds });
  },

  splitClipAtPlayhead: (clipId) => {
    const state = get();
    const beat = state.playheadBeat;
    const targetIds = clipId ? [clipId] : state.selectedClipIds;
    if (!targetIds.length) return;
    get().mutateProject((p) => {
      const newClips: PlaylistClip[] = [];
      for (const c of p.clips) {
        if (targetIds.includes(c.id) && beat > c.startBeat + 0.05 && beat < c.startBeat + c.durationBeats - 0.05) {
          const leftDur = beat - c.startBeat;
          const rightDur = c.durationBeats - leftDur;
          const rightClone: PlaylistClip = {
            ...JSON.parse(JSON.stringify(c)),
            id: `clip-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
            startBeat: beat,
            durationBeats: rightDur,
            offsetBeats: (c.offsetBeats ?? 0) + leftDur,
          };
          c.durationBeats = leftDur;
          newClips.push(rightClone);
        }
      }
      p.clips.push(...newClips);
    });
  },

  setSelectedClips: (selectedClipIds) => set({ selectedClipIds }),

  copySelectedClips: () => {
    const ids = new Set(get().selectedClipIds);
    const clips = get().project.clips.filter((c) => ids.has(c.id));
    set({ clipboardClips: JSON.parse(JSON.stringify(clips)) });
  },

  pasteClipsAtPlayhead: () => {
    const { clipboardClips, playheadBeat } = get();
    if (!clipboardClips.length) return;
    const minStart = Math.min(...clipboardClips.map((c) => c.startBeat));
    const newIds: string[] = [];
    get().mutateProject((p) => {
      for (const c of clipboardClips) {
        const id = `clip-${Date.now()}-${Math.floor(Math.random() * 10000)}`;
        p.clips.push({
          ...JSON.parse(JSON.stringify(c)),
          id,
          startBeat: Math.max(0, playheadBeat + (c.startBeat - minStart)),
        });
        newIds.push(id);
      }
    });
    set({ selectedClipIds: newIds });
  },

  selectPattern: (patternId) =>
    get().mutateProject((p) => {
      p.activePatternId = patternId;
    }, false),

  createPattern: (name) =>
    get().mutateProject((p) => {
      const base = p.patterns[0];
      const idx = p.patterns.length + 1;
      const newId = `pat-${Date.now()}`;
      const colors = ['#ff6b2b', '#22d3ee', '#a855f7', '#10b981', '#f59e0b'];
      const channels = (base?.channels ?? []).map((ch) => ({
        ...JSON.parse(JSON.stringify(ch)),
        steps: makeEmptySteps(16),
      }));
      p.patterns.push({
        id: newId,
        name: name ?? `Pattern ${idx}`,
        color: colors[idx % colors.length],
        stepCount: 16,
        stepsPerBeat: 4,
        swing: p.swing,
        channels,
        notes: {},
        ccAutomation: {},
      });
      p.activePatternId = newId;
    }),

  duplicateActivePattern: () =>
    get().mutateProject((p) => {
      const cur = p.patterns.find((pt) => pt.id === p.activePatternId);
      if (!cur) return;
      const newId = `pat-${Date.now()}`;
      const copy: Pattern = JSON.parse(JSON.stringify(cur));
      copy.id = newId;
      copy.name = `${cur.name} (Copy)`;
      p.patterns.push(copy);
      p.activePatternId = newId;
    }),

  createPatternVariation: () =>
    get().mutateProject((p) => {
      const cur = p.patterns.find((pt) => pt.id === p.activePatternId);
      if (!cur) return;
      const newId = `pat-${Date.now()}`;
      const copy: Pattern = JSON.parse(JSON.stringify(cur));
      copy.id = newId;
      copy.name = `${cur.name} Var`;
      // Add tasteful rhythmic fill variation on the last beat
      for (const ch of copy.channels) {
        if (ch.name.toLowerCase().includes('hat') || ch.name.toLowerCase().includes('snare')) {
          const last = copy.stepCount - 1;
          if (last >= 2) {
            ch.steps[last].active = true;
            ch.steps[last].ratchet = 2;
          }
        }
      }
      p.patterns.push(copy);
      p.activePatternId = newId;
    }),

  renamePattern: (patternId, name, color) =>
    get().mutateProject((p) => {
      const pat = p.patterns.find((pt) => pt.id === patternId);
      if (pat) {
        pat.name = name;
        if (color) pat.color = color;
      }
    }),

  setPatternStepCount: (count) =>
    get().mutateProject((p) => {
      const pat = p.patterns.find((pt) => pt.id === p.activePatternId);
      if (!pat) return;
      pat.stepCount = count;
      for (const ch of pat.channels) {
        if (ch.steps.length < count) {
          ch.steps.push(...makeEmptySteps(count - ch.steps.length));
        } else if (ch.steps.length > count) {
          ch.steps = ch.steps.slice(0, count);
        }
      }
    }),

  setPatternSwing: (swing) =>
    get().mutateProject((p) => {
      const pat = p.patterns.find((pt) => pt.id === p.activePatternId);
      if (pat) pat.swing = Math.max(0, Math.min(1, swing));
    }),

  toggleStep: (channelId, stepIdx) =>
    get().mutateProject((p) => {
      const pat = p.patterns.find((pt) => pt.id === p.activePatternId);
      const ch = pat?.channels.find((c) => c.id === channelId);
      if (ch && ch.steps[stepIdx]) {
        ch.steps[stepIdx].active = !ch.steps[stepIdx].active;
      }
    }),

  updateStepCell: (channelId, stepIdx, patch) =>
    get().mutateProject((p) => {
      const pat = p.patterns.find((pt) => pt.id === p.activePatternId);
      const ch = pat?.channels.find((c) => c.id === channelId);
      if (ch && ch.steps[stepIdx]) {
        Object.assign(ch.steps[stepIdx], patch);
      }
    }),

  addSequencerChannel: (name, instrument, mixerChannelId = 'ch-1') =>
    get().mutateProject((p) => {
      const pat = p.patterns.find((pt) => pt.id === p.activePatternId);
      if (!pat) return;
      const newId = `seq-${Date.now()}`;
      const colors = ['#f97316', '#06b6d4', '#eab308', '#a855f7', '#10b981'];
      pat.channels.push({
        id: newId,
        name,
        color: colors[pat.channels.length % colors.length],
        mixerChannelId,
        instrument,
        volume: 0.9,
        pan: 0,
        pitch: 0,
        mute: false,
        solo: false,
        steps: makeEmptySteps(pat.stepCount),
      });
      set({ selectedPatternChannelId: newId });
    }),

  deleteSequencerChannel: (channelId) =>
    get().mutateProject((p) => {
      const pat = p.patterns.find((pt) => pt.id === p.activePatternId);
      if (!pat || pat.channels.length <= 1) return;
      pat.channels = pat.channels.filter((c) => c.id !== channelId);
      delete pat.notes[channelId];
      delete pat.ccAutomation[channelId];
      if (get().selectedPatternChannelId === channelId) {
        set({ selectedPatternChannelId: pat.channels[0]?.id ?? '' });
      }
      const target = get().openInstrumentTarget;
      if (target && target.patternId === pat.id && target.channelId === channelId) {
        set({ openInstrumentTarget: null });
      }
    }),

  deleteActivePattern: () =>
    get().mutateProject((p) => {
      if (p.patterns.length <= 1) return;
      const removedId = p.activePatternId;
      p.patterns = p.patterns.filter((pt) => pt.id !== removedId);
      p.clips = p.clips.filter((c) => c.patternId !== removedId);
      p.patternChain = p.patternChain.filter((id) => id !== removedId);
      p.activePatternId = p.patterns[0].id;
      const nextFirstChan = p.patterns[0].channels[0]?.id ?? '';
      set({ selectedPatternChannelId: nextFirstChan });
    }),

  updateSequencerChannel: (channelId, patch) =>
    get().mutateProject((p) => {
      const pat = p.patterns.find((pt) => pt.id === p.activePatternId);
      const ch = pat?.channels.find((c) => c.id === channelId);
      if (ch) Object.assign(ch, patch);
    }),

  setSelectedPatternChannel: (selectedPatternChannelId) => set({ selectedPatternChannelId }),

  addPatternToPlaylist: (patternId, trackId, startBeat) =>
    get().mutateProject((p) => {
      const pat = p.patterns.find((pt) => pt.id === patternId);
      if (!pat) return;
      const dur = pat.stepCount / pat.stepsPerBeat;
      p.clips.push({
        id: `clip-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        trackId,
        type: 'pattern',
        name: pat.name,
        color: pat.color,
        startBeat,
        durationBeats: dur,
        offsetBeats: 0,
        patternId,
      });
    }),

  addMidiNote: (note) =>
    get().mutateProject((p) => {
      const pat = p.patterns.find((pt) => pt.id === p.activePatternId);
      if (!pat) return;
      const chId = get().selectedPatternChannelId;
      if (!pat.notes[chId]) pat.notes[chId] = [];
      pat.notes[chId].push({ ...note, id: `n-${Date.now()}-${Math.floor(Math.random() * 10000)}` });
    }),

  updateMidiNote: (noteId, patch) =>
    get().mutateProject((p) => {
      const pat = p.patterns.find((pt) => pt.id === p.activePatternId);
      const chId = get().selectedPatternChannelId;
      const list = pat?.notes[chId];
      const n = list?.find((nt) => nt.id === noteId);
      if (n) Object.assign(n, patch);
    }),

  deleteMidiNotes: (noteIds) =>
    get().mutateProject((p) => {
      const pat = p.patterns.find((pt) => pt.id === p.activePatternId);
      const chId = get().selectedPatternChannelId;
      if (!pat?.notes[chId]) return;
      const setIds = new Set(noteIds);
      pat.notes[chId] = pat.notes[chId].filter((n) => !setIds.has(n.id));
    }),

  quantizePianoRoll: (gridBeats, strength = 1) =>
    get().mutateProject((p) => {
      const pat = p.patterns.find((pt) => pt.id === p.activePatternId);
      const chId = get().selectedPatternChannelId;
      const list = pat?.notes[chId];
      if (!list) return;
      for (const n of list) {
        n.startBeat = Math.max(0, quantizeBeat(n.startBeat, gridBeats, strength));
      }
    }),

  setPianoRollScale: (pianoRollScaleRoot, pianoRollScale) => set({ pianoRollScaleRoot, pianoRollScale }),
  setSelectedNoteIds: (selectedNoteIds) => set({ selectedNoteIds }),

  replaceChannelNotes: (channelId, notes) =>
    get().mutateProject((p) => {
      const pat = p.patterns.find((pt) => pt.id === p.activePatternId);
      if (pat) pat.notes[channelId] = notes;
    }),

  updateMixerChannel: (channelId, patch, resync = false) => {
    get().mutateProject(
      (p) => {
        const ch = p.mixerChannels.find((c) => c.id === channelId);
        if (ch) Object.assign(ch, patch);
      },
      false,
      resync
    );
    if (!resync) {
      sonoraEngine.updateMixerChannelLive(get().project, channelId);
    }
  },

  setMixerSend: (sourceId, targetId, amount) =>
    get().mutateProject(
      (p) => {
        const ch = p.mixerChannels.find((c) => c.id === sourceId);
        if (!ch) return;
        const existing = ch.sends.find((s) => s.targetChannelId === targetId);
        if (existing) existing.amount = amount;
        else ch.sends.push({ targetChannelId: targetId, amount });
      },
      true,
      true
    ),

  addEffectToMixer: (channelId, type) =>
    get().mutateProject(
      (p) => {
        const ch = p.mixerChannels.find((c) => c.id === channelId);
        if (!ch) return;
        ch.effects.push(createEffectInstance(type, `fx-${Date.now()}-${Math.floor(Math.random() * 1000)}`));
      },
      true,
      true
    ),

  removeEffectFromMixer: (channelId, effectId) =>
    get().mutateProject(
      (p) => {
        const ch = p.mixerChannels.find((c) => c.id === channelId);
        if (ch) ch.effects = ch.effects.filter((fx) => fx.id !== effectId);
      },
      true,
      true
    ),

  moveEffectInMixer: (channelId, effectId, dir) =>
    get().mutateProject(
      (p) => {
        const ch = p.mixerChannels.find((c) => c.id === channelId);
        if (!ch) return;
        const idx = ch.effects.findIndex((fx) => fx.id === effectId);
        const target = idx + dir;
        if (idx < 0 || target < 0 || target >= ch.effects.length) return;
        const [item] = ch.effects.splice(idx, 1);
        ch.effects.splice(target, 0, item);
      },
      true,
      true
    ),

  updateEffectParams: (channelId, effectId, patch) =>
    get().mutateProject(
      (p) => {
        const ch = p.mixerChannels.find((c) => c.id === channelId);
        const fx = ch?.effects.find((e) => e.id === effectId);
        if (fx) {
          if (patch.params) {
            fx.params = { ...fx.params, ...patch.params };
            const { params: _, ...rest } = patch;
            Object.assign(fx, rest);
          } else {
            Object.assign(fx, patch);
          }
        }
      },
      false,
      true
    ),

  createAutomationClip: (target, trackId, startBeat = 0, durationBeats = 8) =>
    get().mutateProject((p) => {
      let autoTrack = p.tracks.find((t) => t.id === trackId && t.type === 'automation');
      if (!autoTrack) {
        const autoId = `trk-auto-${Date.now()}`;
        autoTrack = {
          id: autoId,
          name: `Auto: ${target.paramName}`,
          type: 'automation',
          color: '#22d3ee',
          mixerChannelId: 'master',
          mute: false,
          solo: false,
          recordArm: false,
          inputMonitoring: false,
          height: 54,
        };
        p.tracks.push(autoTrack);
      }
      p.clips.push({
        id: `clip-auto-${Date.now()}`,
        trackId: autoTrack.id,
        type: 'automation',
        name: `${target.paramName}`,
        color: '#22d3ee',
        startBeat,
        durationBeats,
        offsetBeats: 0,
        automationTarget: target,
        automationPoints: [
          { id: 'ap-1', beat: 0, value: 0.7, curve: 'linear' },
          { id: 'ap-2', beat: durationBeats * 0.5, value: 0.25, curve: 'bezier', tension: 0.4 },
          { id: 'ap-3', beat: durationBeats, value: 0.9, curve: 'linear' },
        ],
      });
    }),

  upsertAutomationPoint: (clipId, point) =>
    get().mutateProject((p) => {
      const clip = p.clips.find((c) => c.id === clipId);
      if (!clip) return;
      if (!clip.automationPoints) clip.automationPoints = [];
      const idx = clip.automationPoints.findIndex((pt) => pt.id === point.id);
      if (idx >= 0) clip.automationPoints[idx] = point;
      else clip.automationPoints.push(point);
    }),

  deleteAutomationPoint: (clipId, pointId) =>
    get().mutateProject((p) => {
      const clip = p.clips.find((c) => c.id === clipId);
      if (clip?.automationPoints) {
        clip.automationPoints = clip.automationPoints.filter((pt) => pt.id !== pointId);
      }
    }),

  toggleRecording: async () => {
    const state = get();
    if (!state.isRecording) {
      const armedTrack = state.project.tracks.find((t) => t.recordArm);
      const monitor = armedTrack?.inputMonitoring ?? false;
      try {
        await sonoraEngine.startRecording(monitor);
        if (!state.isPlaying) {
          await sonoraEngine.start('song', state.playheadBeat);
        }
        set({ isRecording: true, isPlaying: true, statusMessage: 'Recording audio input...' });
      } catch (err) {
        set({ statusMessage: `Recording error: ${(err as Error).message}` });
      }
    } else {
      const startBeat = Math.max(0, state.playheadBeat - 4);
      const res = await sonoraEngine.stopRecording('SONORA_Take');
      set({ isRecording: false, statusMessage: res ? `Saved take: ${res.filePath}` : 'Recording stopped' });
      if (res) {
        const armed = state.project.tracks.find((t) => t.recordArm) ?? state.project.tracks[0];
        const durBeats = Math.max(1, (res.durationSec * state.project.bpm) / 60);
        get().addClip({
          trackId: armed.id,
          type: 'audio',
          name: 'Recorded Take',
          color: '#f43f5e',
          startBeat,
          durationBeats: durBeats,
          offsetBeats: 0,
          samplePath: res.filePath,
          gain: 1,
        });
        await get().loadSampleLibrary();
      }
    }
  },

  loadSampleLibrary: async () => {
    if (typeof window === 'undefined' || !window.sonoraAPI) return;
    const samples = await window.sonoraAPI.samples.getLibrary();
    set({ samples });
  },

  toggleSampleFavorite: async (samplePath) => {
    if (typeof window === 'undefined' || !window.sonoraAPI) return;
    const fav = await window.sonoraAPI.samples.toggleFavorite(samplePath);
    set((s) => ({
      samples: s.samples.map((item) => (item.path === samplePath ? { ...item, favorite: fav } : item)),
    }));
  },

  removeSampleFromLibrary: async (samplePath) => {
    if (typeof window !== 'undefined' && window.sonoraAPI) {
      const updated = await window.sonoraAPI.samples.remove(samplePath);
      set({ samples: updated });
    } else {
      set((s) => ({ samples: s.samples.filter((item) => item.path !== samplePath) }));
    }
  },

  checkMissingSamples: async () => {
    if (typeof window === 'undefined' || !window.sonoraAPI) return;
    const proj = get().project;
    const paths = new Set<string>();
    for (const c of proj.clips) if (c.samplePath) paths.add(c.samplePath);
    for (const p of proj.patterns) {
      for (const ch of p.channels) {
        if (ch.instrument.type === 'sampler' && ch.instrument.config.samplePath) {
          paths.add(ch.instrument.config.samplePath);
        }
      }
    }
    const missing: string[] = [];
    for (const sp of paths) {
      const ok = await window.sonoraAPI.fs.fileExists(sp);
      if (!ok) missing.push(sp);
    }
    set({ missingSamples: missing });
  },

  relinkMissingSample: (oldPath, newPath) => {
    get().mutateProject((p) => {
      for (const c of p.clips) {
        if (c.samplePath === oldPath) c.samplePath = newPath;
      }
      for (const pat of p.patterns) {
        for (const ch of pat.channels) {
          if (ch.instrument.type === 'sampler' && ch.instrument.config.samplePath === oldPath) {
            ch.instrument.config.samplePath = newPath;
          }
        }
      }
    });
    get().checkMissingSamples();
  },

  togglePanel: (panel) => set((s) => ({ [panel]: !s[panel] } as any)),
  setActiveModal: (activeModal) => set({ activeModal }),
  setOpenInstrumentTarget: (openInstrumentTarget) => set({ openInstrumentTarget }),
  setOpenEffectsMixerId: (openEffectsMixerId) => set({ openEffectsMixerId }),
  setPanelSize: (panel, size) => set({ [panel]: size } as any),
  setShortcuts: (shortcuts) => set({ shortcuts }),
  setSampleRateAndBuffer: async (sampleRate, bufferSize) => {
    get().mutateProject((p) => {
      p.sampleRate = sampleRate;
    }, false);
    set({ bufferSize });
    const status = await sonoraEngine.init(sampleRate, bufferSize);
    set({
      statusMessage: status.error
        ? `Audio Engine warning: ${status.error}`
        : `Audio Engine active (${status.sampleRate} Hz, ${bufferSize} smp, latency ${status.baseLatencyMs} ms)`,
    });
  },
  setVstScanResult: (scannedVstPlugins, vstScanNotice) => set({ scannedVstPlugins, vstScanNotice }),
}));
