import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getColorForHeight,
  hexToRgb,
  lerpColor,
  getGradientColor,
  getBuildingColor,
  TYPE_COLORS,
  SOURCE_COLORS,
} from '../colors';
import type { BuildingData } from '../types';

const baseBuilding: BuildingData = {
  id: 'b-color-1',
  osmId: 2002,
  coordinates: [
    [0, 0],
    [10, 0],
    [10, 10],
    [0, 10],
  ],
  height: 25,
  estimatedFloors: 7,
  osmLevels: 7,
  buildingType: 'commercial',
  name: 'Color Test Tower',
  heightSource: 'raster',
  baseElevation: 560,
};

test('getColorForHeight maps height bands accurately', () => {
  assert.equal(getColorForHeight(3), '#00f5ff');
  assert.equal(getColorForHeight(10), '#00e676');
  assert.equal(getColorForHeight(20), '#ffea00');
  assert.equal(getColorForHeight(45), '#ff9100');
  assert.equal(getColorForHeight(120), '#ff1744');
});

test('hexToRgb converts hex colors to normalized 0..1 channels', () => {
  const rgb = hexToRgb('#ff00ff');
  assert.equal(rgb.r, 1);
  assert.equal(rgb.g, 0);
  assert.equal(rgb.b, 1);
});

test('lerpColor interpolates endpoints and midpoint', () => {
  assert.equal(lerpColor('#000000', '#ffffff', 0), '#000000');
  assert.equal(lerpColor('#000000', '#ffffff', 1), '#ffffff');
  assert.equal(lerpColor('#000000', '#ffffff', 0.5), '#808080');
});

test('getGradientColor returns valid hex string across heights', () => {
  for (const h of [0, 5, 20, 40, 80]) {
    assert.match(getGradientColor(h, 60), /^#[0-9a-f]{6}$/i);
  }
});

test('getBuildingColor resolves all render modes', () => {
  assert.equal(getBuildingColor(baseBuilding, 'xray'), '#00f5ff');
  assert.equal(getBuildingColor(baseBuilding, 'type'), TYPE_COLORS.commercial.color);
  assert.equal(getBuildingColor(baseBuilding, 'quality'), SOURCE_COLORS.raster.color);
  assert.equal(getBuildingColor(baseBuilding, 'flood', 60, 565), '#ff1744');
  assert.equal(getBuildingColor(baseBuilding, 'flood', 60, 550), '#37474f');
  assert.match(getBuildingColor(baseBuilding, 'solar'), /^#[0-9a-f]{6}$/i);
  assert.match(getBuildingColor(baseBuilding, 'height', 60), /^#[0-9a-f]{6}$/i);
});
