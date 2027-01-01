import { BuildingData } from './types';

const USABLE_ROOF_RATIO = 0.65;
const PANEL_EFFICIENCY = 0.18;
const PERFORMANCE_RATIO = 0.78;
const CO2_KG_PER_KWH = 0.82;

export interface BuildingComparisonMetrics {
  id: string;
  displayName: string;
  ulpin2d: string;
  surveyNumber: string;
  buildingType: string;
  heightSource: string;
  heightM: number;
  floors: number;
  footprintM2: number;
  grossFloorAreaM2: number;
  volumeM3: number;
  verticalUnits: number;
  hasFloorPlan: boolean;
  baseElevationM: number;
  floodMarginM: number;
  isFloodSafe: boolean;
  dailySolarKwh: number;
  annualSolarMwh: number;
  annualCo2OffsetTons: number;
}

export function computePolygonAreaM2(coordinates?: [number, number][]): number {
  if (!coordinates || coordinates.length < 3) return 0;
  let area = 0;
  for (let i = 0; i < coordinates.length; i++) {
    const [x1, y1] = coordinates[i];
    const [x2, y2] = coordinates[(i + 1) % coordinates.length];
    area += x1 * y2 - x2 * y1;
  }
  return Math.abs(area) * 0.5;
}

export function computeBuildingMetrics(
  building: BuildingData,
  floodLevelMeters: number,
  defaultElevation = 569.0,
  solarGhi = 5.5
): BuildingComparisonMetrics {
  const footprintM2 =
    typeof building.footprintArea === 'number' &&
    Number.isFinite(building.footprintArea) &&
    building.footprintArea > 0
      ? building.footprintArea
      : computePolygonAreaM2(building.coordinates);

  const floors = Math.max(1, building.estimatedFloors || building.floorsCount || 1);
  const grossFloorAreaM2 = footprintM2 * floors;
  const volumeM3 = footprintM2 * Math.max(building.height, 0);
  const verticalUnits = building.unitsCount ?? building.floorsCount ?? floors;

  const baseElevationM =
    typeof building.baseElevation === 'number' && Number.isFinite(building.baseElevation)
      ? building.baseElevation
      : defaultElevation;

  const floodMarginM = baseElevationM - floodLevelMeters;
  const dailySolarKwh =
    footprintM2 * USABLE_ROOF_RATIO * PANEL_EFFICIENCY * solarGhi * PERFORMANCE_RATIO;
  const annualSolarMwh = (dailySolarKwh * 365) / 1000;
  const annualCo2OffsetTons = (dailySolarKwh * 365 * CO2_KG_PER_KWH) / 1000;

  return {
    id: building.id,
    displayName:
      building.name || (building.osmId ? `Building #${building.osmId}` : `Parcel ${building.id.slice(0, 8)}`),
    ulpin2d: building.ulpin2d || 'Unassigned',
    surveyNumber: building.surveyNumber || 'N/A',
    buildingType: building.buildingType || 'yes',
    heightSource: building.heightSource || 'default',
    heightM: Math.round(building.height * 10) / 10,
    floors,
    footprintM2: Math.round(footprintM2),
    grossFloorAreaM2: Math.round(grossFloorAreaM2),
    volumeM3: Math.round(volumeM3),
    verticalUnits,
    hasFloorPlan: Boolean(building.hasFloorPlan),
    baseElevationM: Math.round(baseElevationM * 10) / 10,
    floodMarginM: Math.round(floodMarginM * 10) / 10,
    isFloodSafe: floodMarginM > 0,
    dailySolarKwh: Math.round(dailySolarKwh * 10) / 10,
    annualSolarMwh: Math.round(annualSolarMwh * 10) / 10,
    annualCo2OffsetTons: Math.round(annualCo2OffsetTons * 10) / 10,
  };
}

export function buildComparisonCsv(metricsList: BuildingComparisonMetrics[]): string {
  const escapeCell = (val: string | number | boolean): string => {
    const str = String(val);
    return /[",\n\r]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
  };

  const headers = ['Metric', ...metricsList.map((m) => m.displayName)];
  const rows: Array<[string, (m: BuildingComparisonMetrics) => string | number | boolean]> = [
    ['2D ULPIN', (m) => m.ulpin2d],
    ['Survey Number', (m) => m.surveyNumber],
    ['Building Type', (m) => m.buildingType],
    ['Height Source', (m) => m.heightSource],
    ['Height (m)', (m) => m.heightM],
    ['Estimated Floors', (m) => m.floors],
    ['Footprint Area (m2)', (m) => m.footprintM2],
    ['Gross Floor Area (m2)', (m) => m.grossFloorAreaM2],
    ['Built Volume (m3)', (m) => m.volumeM3],
    ['3D Vertical Units', (m) => m.verticalUnits],
    ['Base Elevation (m MSL)', (m) => m.baseElevationM],
    ['Flood Safety Margin (m)', (m) => m.floodMarginM],
    ['Flood Status', (m) => (m.isFloodSafe ? 'Safe' : 'Inundated')],
    ['Daily Solar PV (kWh)', (m) => m.dailySolarKwh],
    ['Annual Solar PV (MWh)', (m) => m.annualSolarMwh],
    ['Annual CO2 Offset (tons)', (m) => m.annualCo2OffsetTons],
  ];

  return [
    headers.map(escapeCell).join(','),
    ...rows.map(([label, getter]) => [label, ...metricsList.map((m) => getter(m))].map(escapeCell).join(',')),
  ].join('\n');
}
