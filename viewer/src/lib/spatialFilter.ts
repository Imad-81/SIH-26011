import {
  BuildingData,
  SpatialFilterCriteria,
  SpatialFilterSummary,
  DEFAULT_SPATIAL_FILTER,
} from './types';

const SOLAR_USABLE_ROOF_RATIO = 0.65;
const SOLAR_PANEL_EFFICIENCY = 0.18;
const SOLAR_PERFORMANCE_RATIO = 0.78;

export function isFilterActive(criteria: SpatialFilterCriteria): boolean {
  return (
    criteria.minHeight > DEFAULT_SPATIAL_FILTER.minHeight ||
    criteria.maxHeight < DEFAULT_SPATIAL_FILTER.maxHeight ||
    criteria.buildingTypes.length > 0 ||
    criteria.heightSources.length > 0 ||
    criteria.onlyWithFloorPlans ||
    criteria.floodStatus !== 'all'
  );
}

export function estimateBuildingFootprintM2(building: BuildingData): number {
  if (typeof building.footprintArea === 'number' && Number.isFinite(building.footprintArea) && building.footprintArea > 0) {
    return building.footprintArea;
  }

  const coords = building.coordinates;
  if (!coords || coords.length < 3) return 0;

  let area = 0;
  for (let i = 0; i < coords.length; i++) {
    const [x1, y1] = coords[i];
    const [x2, y2] = coords[(i + 1) % coords.length];
    area += x1 * y2 - x2 * y1;
  }
  return Math.abs(area) * 0.5;
}

export function isBuildingInundated(
  building: BuildingData,
  floodLevelMeters: number,
  defaultElevation: number
): boolean {
  const baseElev =
    typeof building.baseElevation === 'number' && Number.isFinite(building.baseElevation)
      ? building.baseElevation
      : defaultElevation;
  return baseElev <= floodLevelMeters;
}

export function filterBuildings(
  buildings: BuildingData[],
  criteria: SpatialFilterCriteria,
  floodLevelMeters: number,
  defaultElevation = 569.0
): BuildingData[] {
  if (!buildings || buildings.length === 0) return [];

  const typeSet = criteria.buildingTypes.length > 0 ? new Set(criteria.buildingTypes.map((t) => t.toLowerCase())) : null;
  const sourceSet = criteria.heightSources.length > 0 ? new Set(criteria.heightSources.map((s) => s.toLowerCase())) : null;

  return buildings.filter((b) => {
    if (b.height < criteria.minHeight || b.height > criteria.maxHeight) {
      return false;
    }

    if (typeSet) {
      const normalizedType = (b.buildingType || 'yes').toLowerCase();
      if (!typeSet.has(normalizedType)) return false;
    }

    if (sourceSet) {
      const normalizedSource = (b.heightSource || 'default').toLowerCase();
      if (!sourceSet.has(normalizedSource)) return false;
    }

    if (criteria.onlyWithFloorPlans && !b.hasFloorPlan) {
      return false;
    }

    if (criteria.floodStatus !== 'all') {
      const inundated = isBuildingInundated(b, floodLevelMeters, defaultElevation);
      if (criteria.floodStatus === 'inundated' && !inundated) return false;
      if (criteria.floodStatus === 'safe' && inundated) return false;
    }

    return true;
  });
}

export function getHighlightedBuildingIds(
  buildings: BuildingData[],
  criteria: SpatialFilterCriteria,
  floodLevelMeters: number,
  defaultElevation = 569.0
): Set<string> | undefined {
  if (!isFilterActive(criteria)) return undefined;
  const matched = filterBuildings(buildings, criteria, floodLevelMeters, defaultElevation);
  return new Set(matched.map((b) => b.id));
}

export function summarizeFilteredBuildings(
  matched: BuildingData[],
  totalCount: number,
  floodLevelMeters: number,
  defaultElevation = 569.0,
  solarGhi = 5.5
): SpatialFilterSummary {
  let totalFootprintM2 = 0;
  let totalVolumeM3 = 0;
  let inundatedCount = 0;

  for (let i = 0; i < matched.length; i++) {
    const b = matched[i];
    const footprint = estimateBuildingFootprintM2(b);
    totalFootprintM2 += footprint;
    totalVolumeM3 += footprint * Math.max(b.height, 0);
    if (isBuildingInundated(b, floodLevelMeters, defaultElevation)) {
      inundatedCount++;
    }
  }

  const dailySolarKwh =
    totalFootprintM2 * SOLAR_USABLE_ROOF_RATIO * SOLAR_PANEL_EFFICIENCY * solarGhi * SOLAR_PERFORMANCE_RATIO;
  const estimatedAnnualSolarMwh = (dailySolarKwh * 365) / 1000;

  return {
    matchedCount: matched.length,
    totalCount,
    totalFootprintM2: Math.round(totalFootprintM2),
    totalVolumeM3: Math.round(totalVolumeM3),
    estimatedAnnualSolarMwh: Math.round(estimatedAnnualSolarMwh * 10) / 10,
    inundatedCount,
  };
}

export function getDistinctFilterFacets(buildings: BuildingData[]): {
  buildingTypes: Array<{ value: string; count: number }>;
  heightSources: Array<{ value: string; count: number }>;
  maxDatasetHeight: number;
} {
  const typeCounts = new Map<string, number>();
  const sourceCounts = new Map<string, number>();
  let maxDatasetHeight = 100;

  for (let i = 0; i < buildings.length; i++) {
    const b = buildings[i];
    const t = (b.buildingType || 'yes').toLowerCase();
    const s = (b.heightSource || 'default').toLowerCase();
    typeCounts.set(t, (typeCounts.get(t) ?? 0) + 1);
    sourceCounts.set(s, (sourceCounts.get(s) ?? 0) + 1);
    if (b.height > maxDatasetHeight) {
      maxDatasetHeight = Math.ceil(b.height / 10) * 10;
    }
  }

  const buildingTypes = Array.from(typeCounts.entries())
    .map(([value, count]) => ({ value, count }))
    .sort((a, b) => b.count - a.count);

  const heightSources = Array.from(sourceCounts.entries())
    .map(([value, count]) => ({ value, count }))
    .sort((a, b) => b.count - a.count);

  return { buildingTypes, heightSources, maxDatasetHeight };
}
