'use client';

import { useMemo } from 'react';
import { Ruler, X, RotateCcw, Compass } from 'lucide-react';
import { BuildingData } from '@/lib/types';
import { computeSpatialMeasurement, formatDistance } from '@/lib/measure';

interface MeasurementHUDProps {
  active: boolean;
  measureFrom: BuildingData | null;
  measureTo: BuildingData | null;
  centerElevation?: number;
  onClear: () => void;
  onExit: () => void;
}

export default function MeasurementHUD({
  active,
  measureFrom,
  measureTo,
  centerElevation = 569.0,
  onClear,
  onExit,
}: MeasurementHUDProps) {
  const result = useMemo(() => {
    if (!measureFrom || !measureTo) return null;
    return computeSpatialMeasurement(measureFrom, measureTo, centerElevation);
  }, [measureFrom, measureTo, centerElevation]);

  if (!active) return null;

  const labelFor = (b: BuildingData) =>
    b.name || (b.osmId ? `Building #${b.osmId}` : `Parcel ${b.id.slice(0, 6)}`);

  return (
    <div
      className="fixed bottom-12 left-4 z-40 w-80 rounded-2xl p-4 text-xs text-slate-200"
      style={{
        background: 'rgba(10, 15, 32, 0.94)',
        backdropFilter: 'blur(24px)',
        border: '1px solid rgba(0, 245, 255, 0.35)',
        boxShadow: '0 16px 48px rgba(0, 0, 0, 0.7)',
      }}
    >
      <div className="flex items-center justify-between pb-2.5 mb-2.5 border-b border-white/10">
        <div className="flex items-center gap-2">
          <Ruler size={15} className="text-cyan-400" />
          <span className="font-mono font-bold uppercase tracking-wider text-white">
            3D Spatial Ruler
          </span>
        </div>
        <div className="flex items-center gap-1">
          {(measureFrom || measureTo) && (
            <button
              onClick={onClear}
              className="p-1 rounded-lg bg-white/5 hover:bg-white/15 text-slate-300 hover:text-white transition-colors cursor-pointer"
              title="Reset measurement points"
            >
              <RotateCcw size={13} />
            </button>
          )}
          <button
            onClick={onExit}
            className="p-1 rounded-lg bg-white/5 hover:bg-rose-500/20 text-slate-300 hover:text-rose-300 transition-colors cursor-pointer"
            title="Exit measure mode"
          >
            <X size={13} />
          </button>
        </div>
      </div>

      {!measureFrom && (
        <p className="text-slate-300 leading-relaxed">
          Click any <span className="text-cyan-300 font-semibold">first building</span> in the 3D scene to set the origin point.
        </p>
      )}

      {measureFrom && !measureTo && (
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-[11px]">
            <span className="w-2 h-2 rounded-full bg-cyan-400 shrink-0" />
            <span className="text-slate-400">From:</span>
            <span className="text-white font-semibold truncate">{labelFor(measureFrom)}</span>
          </div>
          <p className="text-cyan-300/90 text-[11px]">
            Now click a <span className="font-bold">second building</span> to measure 3D distance &amp; bearing.
          </p>
        </div>
      )}

      {result && measureFrom && measureTo && (
        <div className="space-y-3">
          <div className="space-y-1 text-[11px]">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-cyan-400 shrink-0" />
              <span className="text-slate-400 w-9">From</span>
              <span className="text-white font-semibold truncate">{labelFor(measureFrom)}</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-pink-500 shrink-0" />
              <span className="text-slate-400 w-9">To</span>
              <span className="text-white font-semibold truncate">{labelFor(measureTo)}</span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div className="rounded-xl p-2.5 bg-white/5 border border-white/10">
              <div className="text-[9px] uppercase text-slate-400 font-mono">Horizontal</div>
              <div className="text-sm font-mono font-bold text-cyan-300">
                {formatDistance(result.horizontalDistanceM)}
              </div>
            </div>
            <div className="rounded-xl p-2.5 bg-white/5 border border-white/10">
              <div className="text-[9px] uppercase text-slate-400 font-mono">3D Line-of-Sight</div>
              <div className="text-sm font-mono font-bold text-white">
                {formatDistance(result.euclideanDistanceM)}
              </div>
            </div>
            <div className="rounded-xl p-2.5 bg-white/5 border border-white/10">
              <div className="text-[9px] uppercase text-slate-400 font-mono">Roof ΔZ</div>
              <div className="text-sm font-mono font-bold text-amber-300">
                {result.roofDeltaM >= 0 ? `+${result.roofDeltaM}` : result.roofDeltaM} m
              </div>
            </div>
            <div className="rounded-xl p-2.5 bg-white/5 border border-white/10">
              <div className="text-[9px] uppercase text-slate-400 font-mono flex items-center gap-1">
                <Compass size={10} /> Bearing
              </div>
              <div className="text-sm font-mono font-bold text-emerald-300">
                {result.bearingDeg}° {result.compassDirection}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
