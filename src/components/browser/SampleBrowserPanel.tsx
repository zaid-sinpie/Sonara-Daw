import React, { useMemo, useState } from 'react';
import { FolderPlus, Search, Star, Play, Plus, Music, Upload, X, Trash2 } from 'lucide-react';
import { useDawStore } from '@/store/useDawStore';
import { sonoraEngine } from '@/audio/AudioEngine';
import { extractWaveformPeaks } from '@/utils/audioUtils';

export const SampleBrowserPanel: React.FC = () => {
  const {
    samples,
    project,
    toggleSampleFavorite,
    removeSampleFromLibrary,
    loadSampleLibrary,
    addSequencerChannel,
    addClip,
    playheadBeat,
    togglePanel,
    setStatus,
  } = useDawStore();

  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  const [previewPeaks, setPreviewPeaks] = useState<number[]>([]);
  const [previewName, setPreviewName] = useState<string>('');

  const categories = useMemo(() => {
    const set = new Set<string>(['All']);
    for (const s of samples) set.add(s.category);
    return Array.from(set);
  }, [samples]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return samples.filter((s) => {
      if (onlyFavorites && !s.favorite) return false;
      if (selectedCategory !== 'All' && s.category !== selectedCategory) return false;
      if (q && !s.name.toLowerCase().includes(q) && !s.category.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [samples, search, selectedCategory, onlyFavorites]);

  const handlePreview = async (filePath: string, name: string) => {
    setPreviewName(name);
    await sonoraEngine.previewSample(filePath);
    const buf = sonoraEngine.getSampleDecoder().getCached(filePath);
    if (buf) {
      setPreviewPeaks(extractWaveformPeaks(buf, 64));
    }
  };

  const handleBrowseFolder = async () => {
    if (!window.sonoraAPI) return;
    const res = await window.sonoraAPI.samples.browseFolder();
    if (res) {
      await loadSampleLibrary();
      setStatus(`Indexed ${res.count} samples from ${res.folder}`);
    }
  };

  const handleImportFiles = async () => {
    if (!window.sonoraAPI) return;
    const paths = await window.sonoraAPI.samples.importDialog();
    if (paths.length) {
      await loadSampleLibrary();
      setStatus(`Imported ${paths.length} file(s)`);
    }
  };

  const handleSendToPlaylist = async (samplePath: string, name: string) => {
    const buf = await sonoraEngine.ensureSampleLoaded(samplePath);
    const durBeats = buf ? Math.max(1, Math.round(((buf.duration * project.bpm) / 60) * 4) / 4) : 4;
    const targetTrack = project.tracks.find((t) => t.type === 'audio') ?? project.tracks[0];
    addClip({
      trackId: targetTrack.id,
      type: 'audio',
      name: name.replace(/\.[^.]+$/, ''),
      color: '#06b6d4',
      startBeat: playheadBeat,
      durationBeats: durBeats,
      offsetBeats: 0,
      samplePath,
      gain: 1,
    });
    setStatus(`Added ${name} to Playlist`);
  };

  const handleSendToSampler = (samplePath: string, name: string) => {
    addSequencerChannel(name.replace(/\.[^.]+$/, ''), {
      type: 'sampler',
      config: {
        samplePath,
        sampleName: name,
        sampleStart: 0,
        sampleEnd: 1,
        pitchSemitones: 0,
        fineTuneCents: 0,
        reverse: false,
        loop: false,
        loopStart: 0,
        loopEnd: 1,
        mode: 'oneshot',
        playbackRate: 1,
        envelope: { attack: 0.004, decay: 0.3, sustain: 0.8, release: 0.15 },
        slices: [0],
      },
    });
    setStatus(`Loaded ${name} into new Sampler channel`);
  };

  return (
    <aside className="h-full flex flex-col bg-[#13151a] border-r border-[#252a34] overflow-hidden">
      <div className="p-2 border-b border-[#252a34] flex items-center justify-between">
        <span className="text-[11px] font-bold uppercase tracking-wider text-[#cfd4de] flex items-center gap-1.5">
          <Music className="w-3.5 h-3.5 text-[#ff6b2b]" /> Browser & Library
        </span>
        <div className="flex items-center gap-1">
          <button onClick={handleImportFiles} className="daw-toolbar-btn p-1" title="Import Audio/MIDI">
            <Upload className="w-3 h-3" />
          </button>
          <button onClick={handleBrowseFolder} className="daw-toolbar-btn p-1" title="Add Sample Folder">
            <FolderPlus className="w-3 h-3" />
          </button>
          <button
            onClick={() => togglePanel('showBrowser')}
            className="daw-toolbar-btn p-1 text-[#9aa2b1] hover:text-white"
            title="Remove Browser & Library from main window (re-open via File -> Browser & Library or F8)"
          >
            <X className="w-3 h-3" />
          </button>
        </div>
      </div>

      {/* Search & Favorites */}
      <div className="p-2 border-b border-[#20242e] space-y-1.5">
        <div className="flex items-center gap-1 bg-[#0d0f13] border border-[#282e3b] rounded px-2 py-1">
          <Search className="w-3.5 h-3.5 text-[#656d7c]" />
          <input
            type="text"
            placeholder="Search samples..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-transparent text-xs text-[#e6e8ec] focus:outline-none"
          />
          <button
            onClick={() => setOnlyFavorites(!onlyFavorites)}
            className={`p-0.5 rounded cursor-pointer ${onlyFavorites ? 'text-[#f59e0b]' : 'text-[#656d7c]'}`}
            title="Show Favorites Only"
          >
            <Star className="w-3.5 h-3.5 fill-current" />
          </button>
        </div>

        <div className="flex flex-wrap gap-1">
          {categories.map((cat) => (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              className={`px-1.5 py-0.5 rounded text-[10px] cursor-pointer ${
                selectedCategory === cat
                  ? 'bg-[#ff6b2b] text-white font-semibold'
                  : 'bg-[#1c2029] text-[#9aa2b1] hover:text-white'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Sample List */}
      <div className="flex-1 overflow-y-auto divide-y divide-[#1b1f28]">
        {filtered.map((s) => (
          <div
            key={s.path}
            draggable
            onDragStart={(e) => {
              e.dataTransfer.setData('application/x-sonora-sample', JSON.stringify({ path: s.path, name: s.name }));
            }}
            onClick={() => handlePreview(s.path, s.name)}
            className="px-2 py-1.5 hover:bg-[#1d212b] flex items-center justify-between gap-1 cursor-pointer group"
          >
            <div className="min-w-0 flex-1">
              <div className="text-[11px] text-[#e6e8ec] truncate">{s.name}</div>
              <div className="text-[9px] text-[#656d7c] flex items-center gap-2">
                <span>{s.category}</span>
                {s.durationSec > 0 && <span>{s.durationSec.toFixed(2)}s</span>}
              </div>
            </div>
            <div className="flex items-center gap-1 opacity-75 group-hover:opacity-100">
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  handlePreview(s.path, s.name);
                }}
                className="p-1 hover:bg-[#2a303f] rounded text-[#10b981]"
                title="Preview"
              >
                <Play className="w-3 h-3" />
              </button>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  handleSendToSampler(s.path, s.name);
                }}
                className="p-1 hover:bg-[#2a303f] rounded text-[#a855f7]"
                title="Load in Sampler Channel"
              >
                <Plus className="w-3 h-3" />
              </button>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  handleSendToPlaylist(s.path, s.name);
                }}
                className="px-1 py-0.5 text-[9px] bg-[#242936] hover:bg-[#32394a] rounded text-[#22d3ee]"
                title="Insert into Playlist"
              >
                ARR
              </button>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  toggleSampleFavorite(s.path);
                }}
                className={`p-0.5 ${s.favorite ? 'text-[#f59e0b]' : 'text-[#505766]'}`}
                title="Favorite"
              >
                <Star className="w-3 h-3 fill-current" />
              </button>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  removeSampleFromLibrary(s.path);
                  setStatus(`Removed ${s.name} from Browser & Library`);
                }}
                className="p-0.5 text-[#505766] hover:text-[#f43f5e]"
                title="Remove from Browser & Library"
              >
                <Trash2 className="w-3 h-3" />
              </button>
            </div>
          </div>
        ))}
        {!filtered.length && (
          <div className="p-4 text-center text-[11px] text-[#656d7c]">
            No samples match filter. Click folder icon to scan local directories.
          </div>
        )}
      </div>

      {/* Waveform Preview Footer */}
      <div className="h-14 bg-[#0d0f13] border-t border-[#252a34] p-1.5 flex flex-col justify-between">
        <div className="text-[10px] text-[#9aa2b1] truncate">{previewName || 'Click any sample to preview waveform'}</div>
        <div className="h-7 flex items-center gap-[1px]">
          {previewPeaks.length > 0 ? (
            previewPeaks.map((pk, i) => (
              <div
                key={i}
                className="flex-1 bg-[#ff6b2b] rounded-xs"
                style={{ height: `${Math.max(8, pk * 100)}%`, opacity: 0.85 }}
              />
            ))
          ) : (
            <div className="w-full h-[1px] bg-[#252a34]" />
          )}
        </div>
      </div>
    </aside>
  );
};
