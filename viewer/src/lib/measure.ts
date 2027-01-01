import { BuildingData } from './types';
import { SCALE, getTerrainY } from './geo';

export interface MeasurementPoint {
  building: BuildingData;
  worldPos: [number, number, number];
  relX: number;
  relY: number;
  roofElevationM: number;
  baseElevationM: number;
}

export interface SpatialMeasurement {
  from: MeasurementPoint;
  to: MeasurementPoint;
  horizontalDistanceM: number;
  elevationDeltaM: number;
  roofDeltaM: number;
  euclideanDistanceM: number;
  bearingDeg: number;
  compassDirection: string;
}

export function getBuildingCentroidRel(building: BuildingData): [number, number] {
  if (building.centroid && building.centroid.length === 2) {
    return [building.centroid[0], building.centroid[1]];
  }
  const coords = building.coordinates;
  if (!coords || coords.length === 0) return [0, 0];
  let cx = 0;
  let cy = 0;
  for (let i = 0; i < coords.length; i++) {
    cx += coords[i][0];
    cy += coords[i][1];
  }
  return [cx / coords.length, cy / coords.length];
}

export function createMeasurementPoint(
  building: BuildingData,
  centerElevation = 569.0
): MeasurementPoint {
  const [relX, relY] = getBuildingCentroidRel(building);
  const baseElevationM =
    typeof building.baseElevation === 'number' && Number.isFinite(building.baseElevation)
      ? building.baseElevation
      : centerElevation;
  const roofElevationM = baseElevationM + Math.max(building.height, 0);
  const baseY = getTerrainY(baseElevationM, centerElevation);
  const topY = baseY + Math.max(building.height * SCALE, 0.5) + 2;

  return {
    building,
    worldPos: [relX * SCALE, topY, -relY * SCALE],
    relX,
    relY,
    roofElevationM,
    baseElevationM,
  };
}

export function bearingToCompass(deg: number): string {
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  const normalized = ((deg % 360) + 360) % 360;
  return dirs[Math.round(normalized / 45) % 8];
}

export function computeSpatialMeasurement(
  fromBuilding: BuildingData,
  toBuilding: BuildingData,
  centerElevation = 569.0
): SpatialMeasurement {
  const from = createMeasurementPoint(fromBuilding, centerElevation);
  const to = createMeasurementPoint(toBuilding, centerElevation);

  const dx = to.relX - from.relX;
  const dy = to.relY - from.relY;
  const horizontalDistanceM = Math.hypot(dx, dy);
  const elevationDeltaM = to.baseElevationM - from.baseElevationM;
  const roofDeltaM = to.roofElevationM - from.roofElevationM;
  const euclideanDistanceM = Math.hypot(horizontalDistanceM, roofDeltaM);

  // Bearing clockwise from North (+Y is North, +X is East)
  const rawBearing = (Math.atan2(dx, dy) * 180) / Math.PI;
  const bearingDeg = ((rawBearing % 360) + 360) % 360;

  return {
    from,
    to,
    horizontalDistanceM: Math.round(horizontalDistanceM * 10) / 10,
    elevationDeltaM: Math.round(elevationDeltaM * 10) / 10,
    roofDeltaM: Math.round(roofDeltaM * 10) / 10,
    euclideanDistanceM: Math.round(euclideanDistanceM * 10) / 10,
    bearingDeg: Math.round(bearingDeg * 10) / 10,
    compassDirection: bearingToCompass(bearingDeg),
  };
}

export function formatDistance(meters: number): string {
  if (meters >= 1000) {
    return `${(meters / 1000).toFixed(2)} km`;
  }
  return `${meters.toFixed(1)} m`;
}
