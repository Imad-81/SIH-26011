'use client';

import { X, Scale, Trash2 } from 'lucide-react';
import { BuildingData } from '@/lib/types';

interface CompareTrayProps {
  pinnedBuildings: BuildingData[];
  onRemove: (id: string) => void;
  onClear: () => void;
  onOpenCompare: () => void;
  onFlyTo: (building: BuildingData) => void;
}

export default function CompareTray({
  pinnedBuildings,
  onRemove,
  onClear,
  onOpenCompare,
  onFlyTo,
}: CompareTrayProps) {
  if (pinnedBuildings.length === 0) return null;

  return (
    <div
      className="fixed bottom-12 left-1/2 -translate-x-1/2 z-40 flex items-center gap-2.5 px-3.5 py-2.5 rounded-2xl max-w-[92vw]"
      style={{
        background: 'rgba(10, 15, 32, 0.94)',
        backdropFilter: 'blur(24px)',
        border: '1px solid rgba(0, 245, 255, 0.32)',
        boxShadow: '0 14px 40px rgba(0, 0, 0, 0.65)',
      }}
    >
      <div className="flex items-center gap-1.5 pr-2 border-r border-white/10 shrink-0">
        <Scale size={14} className="text-cyan-400" />
        <span className="text-[11px] font-mono font-bold uppercase tracking-wider text-cyan-300">
          Compare ({pinnedBuildings.length}/3)
        </span>
      </div>

      <div className="flex items-center gap-2 overflow-x-auto">
        {pinnedBuildings.map((b) => (
          <div
            key={b.id}
            className="flex items-center gap-1.5 pl-2.5 pr-1.5 py-1 rounded-xl bg-white/5 border border-white/10 text-xs text-white shrink-0"
          >
            <button
              onClick={() => onFlyTo(b)}
              className="max-w-[130px] truncate hover:text-cyan-300 transition-colors font-medium cursor-pointer"
              title="Fly camera to building"
            >
              {b.name || `Bldg #${b.osmId || b.id.slice(0, 6)}`}
            </button>
            <span className="text-[10px] font-mono text-cyan-400">{b.height.toFixed(0)}m</span>
            <button
              onClick={() => onRemove(b.id)}
              className="p-0.5 rounded-md text-gray-400 hover:text-rose-300 hover:bg-rose-500/15 transition-colors cursor-pointer"
              aria-label="Remove from comparison"
            >
              <X size={12} />
            </button>
          </div>
        ))}
      </div>

      <div className="flex items-center gap-1.5 pl-2 border-l border-white/10 shrink-0">
        <button
          onClick={onOpenCompare}
          disabled={pinnedBuildings.length < 2}
          className="px-3 py-1.5 rounded-xl text-xs font-bold bg-gradient-to-r from-cyan-500 to-blue-500 hover:brightness-110 disabled:opacity-40 disabled:cursor-not-allowed text-slate-950 transition-all cursor-pointer"
          title={pinnedBuildings.length < 2 ? 'Pin at least 2 buildings to compare' : 'Open side-by-side comparison'}
        >
          Compare Now
        </button>
        <button
          onClick={onClear}
          className="p-1.5 rounded-xl bg-white/5 hover:bg-rose-500/20 text-gray-400 hover:text-rose-300 border border-white/10 transition-colors cursor-pointer"
          title="Clear pinned buildings"
        >
          <Trash2 size={13} />
        </button>
      </div>
    </div>
  );
}
