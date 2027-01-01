import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SCALE,
  ELEVATION_SCALE,
  getTerrainY,
  getBuildingCentroid,
  buildingToShape,
  createBuildingGeometry,
} from '../geo';
import type { BuildingData } from '../types';

const sampleBuilding: BuildingData = {
  id: 'b-1',
  osmId: 1001,
  coordinates: [
    [0, 0],
    [20, 0],
    [20, 10],
    [0, 10],
  ],
  height: 45,
  estimatedFloors: 12,
  osmLevels: 12,
  buildingType: 'commercial',
  name: 'Test Tower',
  heightSource: 'osm_tag',
  baseElevation: 580,
};

test('getTerrainY scales elevation difference relative to centerElevation', () => {
  assert.equal(getTerrainY(569, 569), 0);
  assert.equal(getTerrainY(579, 569), 10 * SCALE * ELEVATION_SCALE);
  assert.equal(getTerrainY(559, 569), -10 * SCALE * ELEVATION_SCALE);
});

test('getBuildingCentroid computes arithmetic mean of footprint vertices', () => {
  const [cx, cy] = getBuildingCentroid(sampleBuilding);
  assert.equal(cx, 10);
  assert.equal(cy, 5);
});

test('getBuildingCentroid returns [0, 0] for empty coordinates', () => {
  const empty: BuildingData = { ...sampleBuilding, coordinates: [] };
  assert.deepEqual(getBuildingCentroid(empty), [0, 0]);
});

test('buildingToShape returns null for fewer than 3 vertices', () => {
  const invalid: BuildingData = {
    ...sampleBuilding,
    coordinates: [
      [0, 0],
      [10, 0],
    ],
  };
  assert.equal(buildingToShape(invalid), null);
});

test('buildingToShape and createBuildingGeometry build valid Three.js primitives', () => {
  const shape = buildingToShape(sampleBuilding);
  assert.ok(shape !== null);
  const geom = createBuildingGeometry(sampleBuilding);
  assert.ok(geom !== null);
  assert.ok(geom.attributes.position.count > 0);
});
