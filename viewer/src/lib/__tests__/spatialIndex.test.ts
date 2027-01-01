import test from 'node:test';
import assert from 'node:assert/strict';
import { SpatialGridIndex } from '../spatialIndex';
import type { BuildingData } from '../types';

function makeRectBuilding(
  id: string,
  minX: number,
  maxX: number,
  minY: number,
  maxY: number
): BuildingData {
  return {
    id,
    osmId: null,
    coordinates: [
      [minX, minY],
      [maxX, minY],
      [maxX, maxY],
      [minX, maxY],
    ],
    height: 30,
    estimatedFloors: 8,
    osmLevels: 8,
    buildingType: 'office',
    name: `Building ${id}`,
    heightSource: 'osm_tag',
  };
}

test('SpatialGridIndex locates building containing world (x, z) point', () => {
  const index = new SpatialGridIndex(100);
  // rel_y in [10, 50] maps to world z = -rel_y in [-50, -10]
  const b1 = makeRectBuilding('tower-a', 0, 40, 10, 50);
  const b2 = makeRectBuilding('tower-b', 200, 260, -100, -40);
  index.build([b1, b2]);

  assert.equal(index.queryPoint(20, -30)?.id, 'tower-a');
  assert.equal(index.queryPoint(230, 70)?.id, 'tower-b');
  assert.equal(index.queryPoint(500, 500), null);
});

test('SpatialGridIndex handles polygons spanning multiple grid cells', () => {
  const index = new SpatialGridIndex(50);
  const wideCampus = makeRectBuilding('campus', -80, 120, -40, 90);
  index.build([wideCampus]);

  assert.equal(index.queryPoint(-60, 20)?.id, 'campus');
  assert.equal(index.queryPoint(100, -75)?.id, 'campus');
  assert.equal(index.queryPoint(150, 0), null);
});

test('SpatialGridIndex clears previous entries on rebuild', () => {
  const index = new SpatialGridIndex(100);
  index.build([makeRectBuilding('old', 0, 50, 0, 50)]);
  assert.equal(index.queryPoint(25, -25)?.id, 'old');

  index.build([makeRectBuilding('new', 300, 350, 300, 350)]);
  assert.equal(index.queryPoint(25, -25), null);
  assert.equal(index.queryPoint(325, -325)?.id, 'new');
});
