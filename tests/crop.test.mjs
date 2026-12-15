import assert from 'node:assert/strict';
import test from 'node:test';
import { photoCrop } from '../src/crop.ts';

function assertCrop(actual, expected) {
  for (const key of ['x', 'y', 'width', 'height']) {
    assert.ok(Math.abs(actual[key] - expected[key]) < 1e-8, `${key}: ${actual[key]} !== ${expected[key]}`);
  }
}

test('portrait photos are cropped to 16:9 and position selects the crop', () => {
  const top = photoCrop(800, 1200, { x: 50, y: 0, zoom: 1 });
  const bottom = photoCrop(800, 1200, { x: 50, y: 100, zoom: 1 });
  assertCrop(top, { x: 0, y: 0, width: 800, height: 450 });
  assertCrop(bottom, { x: 0, y: 750, width: 800, height: 450 });
});

test('zoom retains aspect ratio and permits moving to either edge', () => {
  const left = photoCrop(1600, 900, { x: 0, y: 50, zoom: 2 });
  const right = photoCrop(1600, 900, { x: 100, y: 50, zoom: 2 });
  assertCrop(left, { x: 0, y: 225, width: 800, height: 450 });
  assertCrop(right, { x: 800, y: 225, width: 800, height: 450 });
});
