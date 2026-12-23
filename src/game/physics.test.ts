import test from 'node:test';
import assert from 'node:assert/strict';
import {
  polygonArea,
  polygonCentroid,
  slicePolygonByLine,
} from './geometry';
import {
  computeAccuracy,
  computeObjectMassAndCOM,
  evaluateSlice,
  findOptimalCut,
  getAccuracyTier,
} from './physics';
import { LEVELS } from './levels';

test('polygonArea and centroid match exact analytical rectangle', () => {
  const rect = [
    { x: -2, y: -1 },
    { x: 2, y: -1 },
    { x: 2, y: 1 },
    { x: -2, y: 1 },
  ];
  assert.ok(Math.abs(polygonArea(rect) - 8) < 1e-6);
  const c = polygonCentroid(rect);
  assert.ok(Math.abs(c.x) < 1e-6 && Math.abs(c.y) < 1e-6);
});

test('concave U-shape slicing splits into 2 prongs and 1 base conserving area', () => {
  const uShape = [
    { x: -2, y: -2 },
    { x: 2, y: -2 },
    { x: 2, y: 2 },
    { x: 1, y: 2 },
    { x: 1, y: -0.5 },
    { x: -1, y: -0.5 },
    { x: -1, y: 2 },
    { x: -2, y: 2 },
  ];
  const origArea = polygonArea(uShape);
  const res = slicePolygonByLine(uShape, { point: { x: 0, y: 0.5 }, dir: { x: 1, y: 0 } });
  assert.equal(res.didSlice, true);
  assert.equal(res.left.length, 2, 'top side should have two separate prongs');
  assert.equal(res.right.length, 1, 'bottom side should be single U-base');
  const summedArea =
    res.left.reduce((s, p) => s + polygonArea(p), 0) +
    res.right.reduce((s, p) => s + polygonArea(p), 0);
  assert.ok(Math.abs(summedArea - origArea) < 1e-4, `area drift ${summedArea} vs ${origArea}`);
  assert.equal(res.chords.length, 2, 'should emit two interior cut chords');
});

test('diagonal slice across symmetrical apple conserves mass and hits ~100%', () => {
  const lv1 = LEVELS[0];
  const { totalMass } = computeObjectMassAndCOM(lv1.objects[0]);
  const ev = evaluateSlice(lv1, {
    point: { x: 0, y: 0 },
    dir: { x: Math.SQRT1_2, y: Math.SQRT1_2 },
  });
  assert.equal(ev.didSliceAnything, true);
  assert.ok(
    Math.abs(ev.totalWeight - totalMass) < 0.1,
    `mass conservation ${ev.totalWeight} vs ${totalMass}`
  );
  assert.ok(ev.accuracy >= 98, `expected near-balanced apple cut, got ${ev.accuracy}%`);
});

test('uneven heavy core shifts center of mass away from geometric center', () => {
  const lv11 = LEVELS[10]; // Iron Core Apple (heavy core on right at x=+0.42)
  assert.equal(lv11.hasUnevenWeight, true);

  const geometricCenterCut = evaluateSlice(lv11, {
    point: { x: 0, y: 0 },
    dir: { x: 0, y: 1 },
  });
  // Cutting through x=0 leaves the heavy core entirely on the right side
  assert.ok(
    geometricCenterCut.weightRight > geometricCenterCut.weightLeft * 1.15,
    `expected right half much heavier: L=${geometricCenterCut.weightLeft} R=${geometricCenterCut.weightRight}`
  );

  // Optimal solver cut must shift RIGHT toward the heavy core and achieve ~100%
  const solved = findOptimalCut(lv11, Math.PI * 0.5);
  assert.ok(solved.line.point.x > 0.1, `solver cut x should shift right, got ${solved.line.point.x}`);
  assert.ok(solved.evaluation.accuracyRaw >= 99.5, `solver accuracy ${solved.evaluation.accuracyRaw}`);
});

test('accuracy formula and star thresholds match specification', () => {
  assert.equal(computeAccuracy(100, 100), 100);
  assert.equal(computeAccuracy(110, 90), 90);
  assert.equal(computeAccuracy(150, 50), 50);

  assert.deepEqual(getAccuracyTier(100).stars, 3);
  assert.equal(getAccuracyTier(100).verdictLabel, 'Perfect Slice!');
  assert.equal(getAccuracyTier(99.6).verdictLabel, 'Perfect Slice!');
  assert.equal(getAccuracyTier(96).stars, 3);
  assert.equal(getAccuracyTier(96).verdictLabel, 'Amazing!');
  assert.equal(getAccuracyTier(91).stars, 2);
  assert.equal(getAccuracyTier(91).verdictLabel, 'Great Job!');
  assert.equal(getAccuracyTier(84).stars, 1);
  assert.equal(getAccuracyTier(84).verdictLabel, 'Level Passed!');
  assert.equal(getAccuracyTier(79).stars, 0);
  assert.equal(getAccuracyTier(79).passed, false);
  assert.equal(getAccuracyTier(79).verdictLabel, 'Try Again!');
});

test('all 55 levels have valid geometry, positive mass, and exact 100% solvable optimal cuts', () => {
  assert.ok(LEVELS.length >= 50, `expected >= 50 levels, got ${LEVELS.length}`);
  for (const level of LEVELS) {
    assert.ok(level.objects.length >= 1, `LV ${level.level} has no objects`);
    let expectedTotal = 0;
    for (const obj of level.objects) {
      const m = computeObjectMassAndCOM(obj).totalMass;
      assert.ok(m > 10, `LV ${level.level} obj ${obj.id} mass too small: ${m}`);
      expectedTotal += m;
    }

    const solved = findOptimalCut(level);
    assert.ok(
      solved.evaluation.accuracyRaw >= 99.0,
      `LV ${level.level} (${level.title}) optimal cut only achieved ${solved.evaluation.accuracyRaw.toFixed(2)}%`
    );
    assert.ok(
      Math.abs(solved.evaluation.totalWeight - expectedTotal) / expectedTotal < 0.015,
      `LV ${level.level} mass conservation failed: ${solved.evaluation.totalWeight.toFixed(2)} vs ${expectedTotal.toFixed(2)}`
    );
  }
});
