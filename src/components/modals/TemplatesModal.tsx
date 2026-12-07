import React, { useEffect, useState } from 'react';
import { FilePlus2, FolderOpen, X } from 'lucide-react';
import { useDawStore } from '@/store/useDawStore';
import { STARTER_TEMPLATE_LIST } from '@shared/presets';

export const TemplatesModal: React.FC = () => {
  const { activeModal, setActiveModal, newFromTemplate, setProject, setStatus } = useDawStore();
  const [recent, setRecent] = useState<Array<{ id: string; name: string; path: string; bpm: number; updated_at: string }>>([]);

  useEffect(() => {
    if (activeModal === 'templates' && window.sonoraAPI) {
      window.sonoraAPI.project.getRecent().then(setRecent).catch(() => {});
    }
  }, [activeModal]);

  if (activeModal !== 'templates') return null;

  const openRecent = async (filePath: string) => {
    if (!window.sonoraAPI) return;
    const raw = await window.sonoraAPI.project.readFile(filePath);
    if (!raw) {
      setStatus(`Recent project not found on disk: ${filePath}`);
      return;
    }
    setProject(JSON.parse(raw), filePath);
    setActiveModal(null);
  };

  return (
    <div className="fixed inset-0 bg-black/65 flex items-center justify-center z-50">
      <div className="w-[680px] max-h-[85vh] bg-[#161922] border border-[#323848] rounded-lg shadow-2xl flex flex-col overflow-hidden">
        <div className="h-10 bg-[#1c202b] border-b border-[#2b3140] px-4 flex items-center justify-between">
          <span className="font-bold text-sm text-[#e6e8ec] flex items-center gap-2">
            <FilePlus2 className="w-4 h-4 text-[#ff6b2b]" /> Starter Production Templates & Recent Projects
          </span>
          <button onClick={() => setActiveModal(null)} className="text-[#9aa2b1] hover:text-white">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-4 overflow-y-auto">
          <div className="grid grid-cols-2 gap-3">
            {STARTER_TEMPLATE_LIST.map((tpl) => (
              <button
                key={tpl.id}
                onClick={() => {
                  newFromTemplate(tpl.id);
                  setActiveModal(null);
                }}
                className="text-left p-3 rounded-md bg-[#111319] border border-[#272d3b] hover:border-[#ff6b2b] transition-colors cursor-pointer"
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="font-bold text-xs text-[#e6e8ec]">{tpl.name}</span>
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#ff6b2b]/20 text-[#ff8c5a] font-mono">
                    {tpl.bpm} BPM
                  </span>
                </div>
                <div className="text-[10px] text-[#22d3ee] mb-1">{tpl.genre}</div>
                <div className="text-[11px] text-[#9aa2b1]">{tpl.description}</div>
              </button>
            ))}
          </div>

          {recent.length > 0 && (
            <div className="space-y-1.5">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#9aa2b1]">Recent Projects</div>
              <div className="border border-[#252a36] rounded divide-y divide-[#1f242f]">
                {recent.map((r) => (
                  <button
                    key={r.path}
                    onClick={() => openRecent(r.path)}
                    className="w-full px-3 py-2 text-left hover:bg-[#1e232e] flex items-center justify-between cursor-pointer"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <FolderOpen className="w-3.5 h-3.5 text-[#38bdf8] shrink-0" />
                      <span className="text-xs font-medium text-[#e6e8ec] truncate">{r.name}</span>
                    </div>
                    <span className="text-[10px] text-[#656d7c] font-mono">{r.bpm} BPM</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
