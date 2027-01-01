import { AOIData, BuildingData } from './types';
import { estimateBuildingFootprintM2, isBuildingInundated } from './spatialFilter';

const METERS_PER_DEG_LAT = 111320;

function escapeCsvCell(value: string | number | boolean | null | undefined): string {
  if (value === null || value === undefined) return '';
  const str = String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function relativeMetersToLonLat(
  relX: number,
  relY: number,
  centerLat: number,
  centerLon: number
): [number, number] {
  const lat = centerLat + relY / METERS_PER_DEG_LAT;
  const metersPerDegLon = METERS_PER_DEG_LAT * Math.cos((centerLat * Math.PI) / 180);
  const lon = centerLon + relX / (metersPerDegLon || METERS_PER_DEG_LAT);
  return [Number(lon.toFixed(6)), Number(lat.toFixed(6))];
}

export function buildBuildingsCsv(
  buildings: BuildingData[],
  floodLevelMeters: number,
  defaultElevation = 569.0,
  solarGhi = 5.5
): string {
  const headers = [
    'id',
    'name',
    'ulpin_2d',
    'survey_number',
    'village',
    'building_type',
    'height_m',
    'estimated_floors',
    'footprint_m2',
    'volume_m3',
    'base_elevation_m',
    'height_source',
    'has_floor_plan',
    'est_annual_solar_kwh',
    'flood_status',
  ];

  const rows = buildings.map((b) => {
    const footprint = Math.round(estimateBuildingFootprintM2(b));
    const volume = Math.round(footprint * Math.max(b.height, 0));
    const annualSolarKwh = Math.round(footprint * 0.65 * 0.18 * solarGhi * 0.78 * 365);
    const inundated = isBuildingInundated(b, floodLevelMeters, defaultElevation);

    return [
      b.id,
      b.name ?? '',
      b.ulpin2d ?? '',
      b.surveyNumber ?? '',
      b.villageName ?? '',
      b.buildingType ?? 'yes',
      b.height.toFixed(2),
      b.estimatedFloors,
      footprint,
      volume,
      (b.baseElevation ?? defaultElevation).toFixed(2),
      b.heightSource ?? 'default',
      Boolean(b.hasFloorPlan),
      annualSolarKwh,
      inundated ? 'inundated' : 'safe',
    ]
      .map(escapeCsvCell)
      .join(',');
  });

  return [headers.join(','), ...rows].join('\n');
}

export interface GeoJsonFeatureCollection {
  type: 'FeatureCollection';
  metadata: {
    city: string;
    exportedAt: string;
    featureCount: number;
    floodLevelMeters: number;
  };
  features: Array<{
    type: 'Feature';
    id: string;
    properties: Record<string, string | number | boolean | null>;
    geometry: {
      type: 'Polygon';
      coordinates: [number, number][][];
    };
  }>;
}

export function buildBuildingsGeoJson(
  buildings: BuildingData[],
  aoi: AOIData | undefined,
  floodLevelMeters: number,
  defaultElevation = 569.0
): GeoJsonFeatureCollection {
  const centerLat = aoi?.center?.lat ?? 17.437;
  const centerLon = aoi?.center?.lon ?? 78.38;

  const features = buildings
    .filter((b) => b.coordinates && b.coordinates.length >= 3)
    .map((b) => {
      const ring = b.coordinates.map(([x, y]) =>
        relativeMetersToLonLat(x, y, centerLat, centerLon)
      );
      if (
        ring.length > 0 &&
        (ring[0][0] !== ring[ring.length - 1][0] || ring[0][1] !== ring[ring.length - 1][1])
      ) {
        ring.push(ring[0]);
      }

      const holes = (b.holes ?? [])
        .filter((h) => h.length >= 3)
        .map((hole) => {
          const hRing = hole.map(([x, y]) =>
            relativeMetersToLonLat(x, y, centerLat, centerLon)
          );
          if (
            hRing.length > 0 &&
            (hRing[0][0] !== hRing[hRing.length - 1][0] ||
              hRing[0][1] !== hRing[hRing.length - 1][1])
          ) {
            hRing.push(hRing[0]);
          }
          return hRing;
        });

      const footprint = Math.round(estimateBuildingFootprintM2(b));
      const inundated = isBuildingInundated(b, floodLevelMeters, defaultElevation);

      return {
        type: 'Feature' as const,
        id: b.id,
        properties: {
          id: b.id,
          name: b.name ?? null,
          ulpin2d: b.ulpin2d ?? null,
          surveyNumber: b.surveyNumber ?? null,
          villageName: b.villageName ?? null,
          buildingType: b.buildingType ?? 'yes',
          heightM: Number(b.height.toFixed(2)),
          estimatedFloors: b.estimatedFloors,
          footprintM2: footprint,
          baseElevationM: Number((b.baseElevation ?? defaultElevation).toFixed(2)),
          heightSource: b.heightSource ?? 'default',
          hasFloorPlan: Boolean(b.hasFloorPlan),
          floodStatus: inundated ? 'inundated' : 'safe',
        },
        geometry: {
          type: 'Polygon' as const,
          coordinates: [ring, ...holes],
        },
      };
    });

  return {
    type: 'FeatureCollection',
    metadata: {
      city: aoi?.name || aoi?.city || 'GeoVoxel-3D',
      exportedAt: new Date().toISOString(),
      featureCount: features.length,
      floodLevelMeters: Number(floodLevelMeters.toFixed(2)),
    },
    features,
  };
}

export function triggerBrowserDownload(content: string, filename: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}
