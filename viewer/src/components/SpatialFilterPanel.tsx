'use client';

import { useMemo } from 'react';
import {
  AOIData,
  BuildingData,
  DEFAULT_SPATIAL_FILTER,
  FloodFilterMode,
  SpatialFilterCriteria,
  SpatialFilterSummary,
} from '@/lib/types';
import { getDistinctFilterFacets, isFilterActive } from '@/lib/spatialFilter';
import {
  buildBuildingsCsv,
  buildBuildingsGeoJson,
  triggerBrowserDownload,
} from '@/lib/exportData';

interface SpatialFilterPanelProps {
  buildings: BuildingData[];
  matchedBuildings: BuildingData[];
  summary: SpatialFilterSummary;
  criteria: SpatialFilterCriteria;
  onCriteriaChange: (next: SpatialFilterCriteria) => void;
  onClose: () => void;
  aoi?: AOIData;
  floodLevelMeters: number;
  defaultElevation: number;
  solarGhi: number;
  cityId: string;
}

const SOURCE_LABELS: Record<string, string> = {
  landmark_registry: 'Landmark Registry',
  osm_height: 'OSM Height',
  osm_levels: 'OSM Levels',
  raster_annular: 'nDSM Annular',
  raster_ndsm: 'Copernicus nDSM',
  cluster_propagation: 'Cluster k-NN',
  morphological: 'Morphological',
  default: 'Baseline Default',
};

function formatNumber(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(2)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return n.toLocaleString();
}

export default function SpatialFilterPanel({
  buildings,
  matchedBuildings,
  summary,
  criteria,
  onCriteriaChange,
  onClose,
  aoi,
  floodLevelMeters,
  defaultElevation,
  solarGhi,
  cityId,
}: SpatialFilterPanelProps) {
  const facets = useMemo(() => getDistinctFilterFacets(buildings), [buildings]);
  const active = isFilterActive(criteria);
  const topTypes = useMemo(() => facets.buildingTypes.slice(0, 10), [facets.buildingTypes]);

  const toggleItem = (list: string[], value: string): string[] =>
    list.includes(value) ? list.filter((v) => v !== value) : [...list, value];

  const handleExportCsv = () => {
    const csv = buildBuildingsCsv(matchedBuildings, floodLevelMeters, defaultElevation, solarGhi);
    const stamp = new Date().toISOString().slice(0, 10);
    triggerBrowserDownload(csv, `geovoxel-${cityId}-filtered-${stamp}.csv`, 'text/csv;charset=utf-8;');
  };

  const handleExportGeoJson = () => {
    const geojson = buildBuildingsGeoJson(matchedBuildings, aoi, floodLevelMeters, defaultElevation);
    const stamp = new Date().toISOString().slice(0, 10);
    triggerBrowserDownload(
      JSON.stringify(geojson, null, 2),
      `geovoxel-${cityId}-filtered-${stamp}.geojson`,
      'application/geo+json;charset=utf-8;'
    );
  };

  const matchPct =
    summary.totalCount > 0 ? Math.round((summary.matchedCount / summary.totalCount) * 100) : 0;

  return (
    <aside
      className="fixed top-20 left-4 z-40 w-80 max-h-[calc(100vh-7rem)] overflow-y-auto rounded-2xl p-4 text-xs text-gray-200 animate-fade-in"
      style={{
        background: 'rgba(10, 15, 32, 0.92)',
        backdropFilter: 'blur(24px)',
        border: '1px solid rgba(0, 245, 255, 0.28)',
        boxShadow: '0 16px 48px rgba(0, 0, 0, 0.65)',
      }}
    >
      {/* Header */}
      <div className="flex items-center justify-between pb-3 mb-3 border-b border-white/10">
        <div className="flex items-center gap-2">
          <span className="text-base">🔎</span>
          <div>
            <h2 className="text-white font-bold text-xs tracking-wider uppercase font-mono">
              Spatial Query Engine
            </h2>
            <p className="text-[10px] text-cyan-400/90 font-mono">
              {summary.matchedCount.toLocaleString()} / {summary.totalCount.toLocaleString()} buildings ({matchPct}%)
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          {active && (
            <button
              onClick={() =>
                onCriteriaChange({
                  ...DEFAULT_SPATIAL_FILTER,
                  maxHeight: Math.max(250, facets.maxDatasetHeight),
                })
              }
              className="px-2 py-1 rounded-lg text-[10px] font-semibold bg-rose-500/20 text-rose-300 hover:bg-rose-500/30 border border-rose-500/40 transition-colors"
            >
              Reset
            </button>
          )}
          <button
            onClick={onClose}
            aria-label="Close spatial filter panel"
            className="w-6 h-6 rounded-lg bg-white/5 hover:bg-white/15 text-gray-400 hover:text-white flex items-center justify-center transition-colors"
          >
            ✕
          </button>
        </div>
      </div>

      {/* Live Aggregate KPIs */}
      <div className="grid grid-cols-3 gap-2 mb-4">
        <div className="rounded-xl p-2 bg-white/5 border border-white/10">
          <div className="text-[9px] uppercase text-gray-400 font-mono">Footprint</div>
          <div className="text-xs font-bold text-cyan-300 font-mono">
            {formatNumber(summary.totalFootprintM2)} m²
          </div>
        </div>
        <div className="rounded-xl p-2 bg-white/5 border border-white/10">
          <div className="text-[9px] uppercase text-gray-400 font-mono">Volume</div>
          <div className="text-xs font-bold text-indigo-300 font-mono">
            {formatNumber(summary.totalVolumeM3)} m³
          </div>
        </div>
        <div className="rounded-xl p-2 bg-white/5 border border-white/10">
          <div className="text-[9px] uppercase text-gray-400 font-mono">Solar / yr</div>
          <div className="text-xs font-bold text-amber-300 font-mono">
            {formatNumber(summary.estimatedAnnualSolarMwh)} MWh
          </div>
        </div>
      </div>

      {/* Height Range Sliders */}
      <div className="mb-4">
        <div className="flex items-center justify-between mb-1.5">
          <span className="text-[10px] uppercase tracking-wider text-gray-400 font-mono">
            Height Range
          </span>
          <span className="text-[11px] font-mono text-cyan-300 font-semibold">
            {criteria.minHeight}m – {criteria.maxHeight}m
          </span>
        </div>
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <span className="text-[10px] text-gray-400 w-7">Min</span>
            <input
              type="range"
              min={0}
              max={facets.maxDatasetHeight}
              step={2}
              value={criteria.minHeight}
              onChange={(e) => {
                const nextMin = Number(e.target.value);
                onCriteriaChange({
                  ...criteria,
                  minHeight: nextMin,
                  maxHeight: Math.max(nextMin, criteria.maxHeight),
                });
              }}
              className="w-full accent-cyan-400 cursor-pointer"
            />
          </div>
          <div className="flex items-center gap-2">
            <span className="text-[10px] text-gray-400 w-7">Max</span>
            <input
              type="range"
              min={0}
              max={facets.maxDatasetHeight}
              step={2}
              value={Math.min(criteria.maxHeight, facets.maxDatasetHeight)}
              onChange={(e) => {
                const nextMax = Number(e.target.value);
                onCriteriaChange({
                  ...criteria,
                  maxHeight: nextMax,
                  minHeight: Math.min(criteria.minHeight, nextMax),
                });
              }}
              className="w-full accent-cyan-400 cursor-pointer"
            />
          </div>
        </div>
      </div>

      {/* Flood Risk Filter */}
      <div className="mb-4">
        <div className="flex items-center justify-between mb-1.5">
          <span className="text-[10px] uppercase tracking-wider text-gray-400 font-mono">
            Flood Risk (@ {floodLevelMeters.toFixed(1)}m MSL)
          </span>
          <span className="text-[10px] font-mono text-rose-300">
            {summary.inundatedCount} at risk
          </span>
        </div>
        <div className="grid grid-cols-3 gap-1.5">
          {(['all', 'inundated', 'safe'] as FloodFilterMode[]).map((mode) => (
            <button
              key={mode}
              onClick={() => onCriteriaChange({ ...criteria, floodStatus: mode })}
              className={`py-1.5 rounded-lg text-[11px] font-semibold capitalize transition-all border ${
                criteria.floodStatus === mode
                  ? mode === 'inundated'
                    ? 'bg-rose-500/25 text-rose-200 border-rose-400/60'
                    : mode === 'safe'
                      ? 'bg-emerald-500/25 text-emerald-200 border-emerald-400/60'
                      : 'bg-cyan-500/25 text-cyan-200 border-cyan-400/60'
                  : 'bg-white/5 text-gray-400 hover:text-white border-white/10'
              }`}
            >
              {mode}
            </button>
          ))}
        </div>
      </div>

      {/* 3D Floor Plans Toggle */}
      <label className="flex items-center justify-between p-2.5 mb-4 rounded-xl bg-white/5 border border-white/10 cursor-pointer hover:bg-white/10 transition-colors">
        <div>
          <div className="text-xs font-semibold text-white">3D Architectural Floor Plans</div>
          <div className="text-[10px] text-gray-400">Show only landmark unit-decomposed towers</div>
        </div>
        <input
          type="checkbox"
          checked={criteria.onlyWithFloorPlans}
          onChange={(e) =>
            onCriteriaChange({ ...criteria, onlyWithFloorPlans: e.target.checked })
          }
          className="w-4 h-4 accent-cyan-400 cursor-pointer"
        />
      </label>

      {/* Building Typology Chips */}
      {topTypes.length > 0 && (
        <div className="mb-4">
          <div className="text-[10px] uppercase tracking-wider text-gray-400 font-mono mb-1.5">
            Building Type
          </div>
          <div className="flex flex-wrap gap-1.5">
            {topTypes.map(({ value, count }) => {
              const selected = criteria.buildingTypes.includes(value);
              return (
                <button
                  key={value}
                  onClick={() =>
                    onCriteriaChange({
                      ...criteria,
                      buildingTypes: toggleItem(criteria.buildingTypes, value),
                    })
                  }
                  className={`px-2 py-1 rounded-lg text-[10px] font-medium transition-all border ${
                    selected
                      ? 'bg-cyan-500/25 text-cyan-200 border-cyan-400/60'
                      : 'bg-white/5 text-gray-300 hover:bg-white/10 border-white/10'
                  }`}
                >
                  <span className="capitalize">{value.replace(/_/g, ' ')}</span>{' '}
                  <span className="text-gray-400 font-mono">({count})</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Height Confidence Source Chips */}
      {facets.heightSources.length > 0 && (
        <div className="mb-4">
          <div className="text-[10px] uppercase tracking-wider text-gray-400 font-mono mb-1.5">
            Height Data Source
          </div>
          <div className="flex flex-wrap gap-1.5">
            {facets.heightSources.map(({ value, count }) => {
              const selected = criteria.heightSources.includes(value);
              return (
                <button
                  key={value}
                  onClick={() =>
                    onCriteriaChange({
                      ...criteria,
                      heightSources: toggleItem(criteria.heightSources, value),
                    })
                  }
                  className={`px-2 py-1 rounded-lg text-[10px] font-medium transition-all border ${
                    selected
                      ? 'bg-purple-500/25 text-purple-200 border-purple-400/60'
                      : 'bg-white/5 text-gray-300 hover:bg-white/10 border-white/10'
                  }`}
                >
                  <span>{SOURCE_LABELS[value] ?? value.replace(/_/g, ' ')}</span>{' '}
                  <span className="text-gray-400 font-mono">({count})</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Export Controls */}
      <div className="pt-3 border-t border-white/10">
        <div className="text-[10px] uppercase tracking-wider text-gray-400 font-mono mb-2">
          Export Filtered Parcels ({matchedBuildings.length.toLocaleString()})
        </div>
        <div className="grid grid-cols-2 gap-2">
          <button
            onClick={handleExportCsv}
            disabled={matchedBuildings.length === 0}
            className="py-2 px-3 rounded-xl text-[11px] font-semibold bg-cyan-500/20 hover:bg-cyan-500/30 disabled:opacity-40 text-cyan-200 border border-cyan-400/40 transition-all"
          >
            ⬇ Export CSV
          </button>
          <button
            onClick={handleExportGeoJson}
            disabled={matchedBuildings.length === 0}
            className="py-2 px-3 rounded-xl text-[11px] font-semibold bg-emerald-500/20 hover:bg-emerald-500/30 disabled:opacity-40 text-emerald-200 border border-emerald-400/40 transition-all"
          >
            ⬇ GeoJSON
          </button>
        </div>
      </div>
    </aside>
  );
}
