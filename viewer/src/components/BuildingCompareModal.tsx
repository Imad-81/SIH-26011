'use client';

import { useMemo } from 'react';
import { X, Compass, Download, ShieldCheck, AlertTriangle, Scale } from 'lucide-react';
import { BuildingData } from '@/lib/types';
import {
  BuildingComparisonMetrics,
  buildComparisonCsv,
  computeBuildingMetrics,
} from '@/lib/buildingMetrics';

interface BuildingCompareModalProps {
  buildings: BuildingData[];
  floodLevelMeters: number;
  defaultElevation: number;
  solarGhi: number;
  cityId: string;
  onClose: () => void;
  onRemove: (id: string) => void;
  onFlyTo: (building: BuildingData) => void;
}

interface MetricRowConfig {
  key: keyof BuildingComparisonMetrics;
  label: string;
  unit: string;
  higherIsBetter?: boolean;
}

const NUMERIC_ROWS: MetricRowConfig[] = [
  { key: 'heightM', label: 'Building Height', unit: 'm', higherIsBetter: true },
  { key: 'floors', label: 'Estimated Floors', unit: 'fl', higherIsBetter: true },
  { key: 'footprintM2', label: 'Footprint Area', unit: 'm²', higherIsBetter: true },
  { key: 'grossFloorAreaM2', label: 'Gross Floor Area (GFA)', unit: 'm²', higherIsBetter: true },
  { key: 'volumeM3', label: 'Built Volume', unit: 'm³', higherIsBetter: true },
  { key: 'verticalUnits', label: '3D Vertical Units', unit: 'units', higherIsBetter: true },
  { key: 'dailySolarKwh', label: 'Daily Solar PV', unit: 'kWh/d', higherIsBetter: true },
  { key: 'annualSolarMwh', label: 'Annual Solar Yield', unit: 'MWh/yr', higherIsBetter: true },
  { key: 'annualCo2OffsetTons', label: 'CO₂ Offset / Year', unit: 'tons', higherIsBetter: true },
  { key: 'baseElevationM', label: 'Base Elevation', unit: 'm MSL', higherIsBetter: true },
  { key: 'floodMarginM', label: 'Flood Safety Margin', unit: 'm', higherIsBetter: true },
];

export default function BuildingCompareModal({
  buildings,
  floodLevelMeters,
  defaultElevation,
  solarGhi,
  cityId,
  onClose,
  onRemove,
  onFlyTo,
}: BuildingCompareModalProps) {
  const metrics = useMemo(
    () =>
      buildings.map((b) =>
        computeBuildingMetrics(b, floodLevelMeters, defaultElevation, solarGhi)
      ),
    [buildings, floodLevelMeters, defaultElevation, solarGhi]
  );

  if (metrics.length < 2) return null;

  const handleExportCsv = () => {
    const csv = buildComparisonCsv(metrics);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `geovoxel-${cityId}-comparison-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-md">
      <div
        className="w-full max-w-4xl max-h-[88vh] rounded-3xl overflow-hidden flex flex-col"
        style={{
          background: 'linear-gradient(180deg, rgba(11, 16, 33, 0.98) 0%, rgba(7, 10, 22, 0.99) 100%)',
          border: '1px solid rgba(0, 245, 255, 0.3)',
          boxShadow: '0 24px 72px rgba(0, 0, 0, 0.85)',
        }}
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-cyan-500/15 border border-cyan-400/40 flex items-center justify-center text-cyan-300">
              <Scale size={18} />
            </div>
            <div>
              <h2 className="text-white font-bold text-base tracking-tight">
                3D Parcel & Building Comparison Workbench
              </h2>
              <p className="text-xs text-slate-400 font-mono">
                Side-by-side structural, cadastral, solar & flood-margin analysis (@ {floodLevelMeters.toFixed(1)}m MSL)
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleExportCsv}
              className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-200 border border-cyan-400/40 flex items-center gap-1.5 transition-all cursor-pointer"
            >
              <Download size={13} />
              <span>Export CSV</span>
            </button>
            <button
              onClick={onClose}
              className="w-8 h-8 rounded-full bg-white/5 hover:bg-white/15 border border-white/10 text-slate-300 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
              aria-label="Close comparison modal"
            >
              <X size={15} />
            </button>
          </div>
        </div>

        {/* Comparison Grid */}
        <div className="flex-1 overflow-auto p-6">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-white/10">
                <th className="py-3 pr-4 text-[11px] uppercase tracking-wider text-slate-400 font-mono w-48">
                  Metric
                </th>
                {metrics.map((m, idx) => (
                  <th key={m.id} className="py-3 px-3 align-top">
                    <div className="rounded-2xl p-3 bg-white/[0.04] border border-white/10">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-white truncate" title={m.displayName}>
                            {m.displayName}
                          </div>
                          <div className="text-[10px] font-mono text-cyan-400 truncate mt-0.5">
                            {m.ulpin2d}
                          </div>
                          <div className="text-[10px] text-slate-400 mt-0.5 capitalize">
                            {m.buildingType.replace(/_/g, ' ')} · Sy. {m.surveyNumber}
                          </div>
                        </div>
                        <button
                          onClick={() => onRemove(m.id)}
                          className="text-slate-500 hover:text-rose-300 transition-colors cursor-pointer"
                          title="Unpin building"
                        >
                          <X size={13} />
                        </button>
                      </div>
                      <button
                        onClick={() => {
                          onFlyTo(buildings[idx]);
                          onClose();
                        }}
                        className="mt-2.5 w-full py-1 px-2 rounded-lg text-[10px] font-semibold bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-300 border border-cyan-500/30 flex items-center justify-center gap-1 transition-colors cursor-pointer"
                      >
                        <Compass size={11} />
                        <span>Fly To</span>
                      </button>
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06] text-xs">
              {/* Flood Status Row */}
              <tr>
                <td className="py-3 pr-4 text-slate-300 font-medium">Flood Risk Status</td>
                {metrics.map((m) => (
                  <td key={m.id} className="py-3 px-3">
                    {m.isFloodSafe ? (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                        <ShieldCheck size={12} /> Safe (+{m.floodMarginM}m)
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-rose-500/15 text-rose-300 border border-rose-500/30">
                        <AlertTriangle size={12} /> Inundated ({m.floodMarginM}m)
                      </span>
                    )}
                  </td>
                ))}
              </tr>

              {/* Numeric Comparison Rows with Relative Bars */}
              {NUMERIC_ROWS.map((row) => {
                const values = metrics.map((m) => Number(m[row.key]));
                const maxVal = Math.max(...values.map((v) => Math.abs(v)), 1);
                const bestVal = Math.max(...values);

                return (
                  <tr key={String(row.key)} className="hover:bg-white/[0.02]">
                    <td className="py-2.5 pr-4 text-slate-300 font-medium">{row.label}</td>
                    {metrics.map((m) => {
                      const val = Number(m[row.key]);
                      const isBest = row.higherIsBetter && val === bestVal && values.some((v) => v !== bestVal);
                      const pct = Math.max(4, Math.min(100, Math.round((Math.abs(val) / maxVal) * 100)));

                      return (
                        <td key={m.id} className="py-2.5 px-3">
                          <div className="flex items-baseline justify-between gap-2 mb-1">
                            <span
                              className={`font-mono font-bold ${
                                isBest ? 'text-cyan-300' : 'text-white'
                              }`}
                            >
                              {val.toLocaleString()}{' '}
                              <span className="text-[10px] font-normal text-slate-400">
                                {row.unit}
                              </span>
                            </span>
                            {isBest && (
                              <span className="text-[9px] uppercase font-mono px-1.5 py-0.5 rounded bg-cyan-500/20 text-cyan-300">
                                Top
                              </span>
                            )}
                          </div>
                          <div className="h-1.5 w-full rounded-full bg-white/[0.06] overflow-hidden">
                            <div
                              className={`h-full rounded-full ${
                                isBest
                                  ? 'bg-gradient-to-r from-cyan-400 to-blue-400'
                                  : 'bg-slate-500/70'
                              }`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </td>
                      );
                    })}
                  </tr>
                );
              })}

              {/* Height Source Row */}
              <tr>
                <td className="py-3 pr-4 text-slate-300 font-medium">Height Data Source</td>
                {metrics.map((m) => (
                  <td key={m.id} className="py-3 px-3 font-mono text-[11px] text-slate-300">
                    {m.heightSource.replace(/_/g, ' ')}
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
