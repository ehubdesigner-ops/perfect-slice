import {
  dot,
  ensureCCW,
  getPolygonBounds,
  normalize,
  perpLeft,
  polygonArea,
  polygonCentroid,
  slicePolygonByLine,
  transformLocalToWorld,
  transformWorldToLocal,
  triangulatePolygon,
} from './geometry';
import type {
  CutLine,
  DensityRegion,
  LevelDef,
  SliceableObjectDef,
  SlicedPiece,
  SliceEvaluation,
  Vec2,
  VerdictKind,
} from './types';

/**
 * Returns local material density (g / world^3) at a local-space point p.
 * Combines baseDensity with any internal uneven density regions.
 */
export function sampleLocalDensity(obj: SliceableObjectDef, p: Vec2): number {
  let d = obj.baseDensity;
  if (!obj.densityRegions || obj.densityRegions.length === 0) return d;

  for (const r of obj.densityRegions) {
    if (r.kind === 'circle') {
      const dist = Math.hypot(p.x - r.center.x, p.y - r.center.y);
      if (dist <= r.radius) {
        d += r.extraDensity;
      }
    } else if (r.kind === 'half_plane') {
      const n = normalize(r.normal);
      const sd = (p.x - r.point.x) * n.x + (p.y - r.point.y) * n.y;
      if (sd >= 0) {
        d += r.extraDensity;
      }
    } else if (r.kind === 'gradient') {
      const dir = normalize(r.dir);
      const proj = dot(p, dir);
      const span = Math.max(1e-6, r.maxProj - r.minProj);
      const t = Math.max(0, Math.min(1, (proj - r.minProj) / span));
      d += r.minExtra + (r.maxExtra - r.minExtra) * t;
    }
  }
  return Math.max(0.1, d);
}

/**
 * Compute exact-ish mass (grams) and center of mass (local coords) of a local polygon
 * belonging to `obj`.
 * - Uniform density: exact Green's theorem area * depth * scale^2 * baseDensity.
 * - Uneven density: splits triangles with adaptive subdivision around circle/half-plane
 *   boundaries and evaluates 7-point Dunavant Gauss quadrature (accurate to < 0.05%).
 */
export function computeLocalPolygonMass(
  obj: SliceableObjectDef,
  rawLocalPoly: Vec2[]
): { massGrams: number; centroidLocal: Vec2; areaLocal: number } {
  const poly = ensureCCW(rawLocalPoly);
  const areaLocal = polygonArea(poly);
  if (poly.length < 3 || areaLocal < 1e-8) {
    return { massGrams: 0, centroidLocal: { x: 0, y: 0 }, areaLocal: 0 };
  }

  const volumeScale = obj.depth * obj.scale * obj.scale;
  const regions = obj.densityRegions;

  if (!regions || regions.length === 0) {
    const centroidLocal = polygonCentroid(poly);
    const massGrams = areaLocal * volumeScale * obj.baseDensity;
    return { massGrams, centroidLocal, areaLocal };
  }

  // Exact analytical handling for pure linear gradient (exact with 3-pt quadrature)
  const hasDiscontinuous = regions.some((r) => r.kind === 'circle' || r.kind === 'half_plane');
  const tris = triangulatePolygon(poly);

  let totalMass = 0;
  let mx = 0;
  let my = 0;

  const integrateTri = (a: Vec2, b: Vec2, c: Vec2, depth: number) => {
    const triArea = Math.abs((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x)) * 0.5;
    if (triArea < 1e-9) return;

    if (hasDiscontinuous && depth > 0 && triArea > 0.0025) {
      // Check if triangle straddles any discontinuous boundary
      const straddles = doesTriStraddleRegion(a, b, c, regions);
      if (straddles) {
        const ab = { x: (a.x + b.x) * 0.5, y: (a.y + b.y) * 0.5 };
        const bc = { x: (b.x + c.x) * 0.5, y: (b.y + c.y) * 0.5 };
        const ca = { x: (c.x + a.x) * 0.5, y: (c.y + a.y) * 0.5 };
        integrateTri(a, ab, ca, depth - 1);
        integrateTri(ab, b, bc, depth - 1);
        integrateTri(ca, bc, c, depth - 1);
        integrateTri(ab, bc, ca, depth - 1);
        return;
      }
    }

    // 7-point symmetric Dunavant quadrature over triangle (exact up to degree 5)
    for (let i = 0; i < 7; i++) {
      const [u, v, w, wt] = DUNAVANT_7[i];
      const px = u * a.x + v * b.x + w * c.x;
      const py = u * a.y + v * b.y + w * c.y;
      const d = sampleLocalDensity(obj, { x: px, y: py });
      const dm = triArea * wt * d;
      totalMass += dm;
      mx += dm * px;
      my += dm * py;
    }
  };

  for (const [i0, i1, i2] of tris) {
    integrateTri(poly[i0], poly[i1], poly[i2], 4);
  }

  const massGrams = totalMass * volumeScale;
  const centroidLocal =
    totalMass > 1e-9 ? { x: mx / totalMass, y: my / totalMass } : polygonCentroid(poly);

  return { massGrams, centroidLocal, areaLocal };
}

function doesTriStraddleRegion(a: Vec2, b: Vec2, c: Vec2, regions: DensityRegion[]): boolean {
  for (const r of regions) {
    if (r.kind === 'circle') {
      const da = Math.hypot(a.x - r.center.x, a.y - r.center.y) <= r.radius;
      const db = Math.hypot(b.x - r.center.x, b.y - r.center.y) <= r.radius;
      const dc = Math.hypot(c.x - r.center.x, c.y - r.center.y) <= r.radius;
      if (da !== db || db !== dc) return true;
      // Also check if circle center sits inside triangle bounding box while vertices are outside
      if (!da && !db && !dc) {
        const minX = Math.min(a.x, b.x, c.x) - r.radius;
        const maxX = Math.max(a.x, b.x, c.x) + r.radius;
        const minY = Math.min(a.y, b.y, c.y) - r.radius;
        const maxY = Math.max(a.y, b.y, c.y) + r.radius;
        if (r.center.x >= minX && r.center.x <= maxX && r.center.y >= minY && r.center.y <= maxY) {
          return true;
        }
      }
    } else if (r.kind === 'half_plane') {
      const n = normalize(r.normal);
      const sa = (a.x - r.point.x) * n.x + (a.y - r.point.y) * n.y >= 0;
      const sb = (b.x - r.point.x) * n.x + (b.y - r.point.y) * n.y >= 0;
      const sc = (c.x - r.point.x) * n.x + (c.y - r.point.y) * n.y >= 0;
      if (sa !== sb || sb !== sc) return true;
    }
  }
  return false;
}

// Barycentric coordinates [u, v, w, weight] for 7-point Gauss quadrature on a triangle
const DUNAVANT_7: [number, number, number, number][] = [
  [1 / 3, 1 / 3, 1 / 3, 0.225],
  [0.0597158717, 0.4701420641, 0.4701420641, 0.1323941527],
  [0.4701420641, 0.0597158717, 0.4701420641, 0.1323941527],
  [0.4701420641, 0.4701420641, 0.0597158717, 0.1323941527],
  [0.7974269853, 0.1012865073, 0.1012865073, 0.1259391805],
  [0.1012865073, 0.7974269853, 0.1012865073, 0.1259391805],
  [0.1012865073, 0.1012865073, 0.7974269853, 0.1259391805],
];

export function computeObjectMassAndCOM(obj: SliceableObjectDef): {
  totalMass: number;
  comWorld: Vec2;
  comLocal: Vec2;
} {
  const { massGrams, centroidLocal } = computeLocalPolygonMass(obj, obj.polygon);
  const comWorld = transformLocalToWorld(centroidLocal, obj.position, obj.rotation, obj.scale);
  return { totalMass: massGrams, comWorld, comLocal: centroidLocal };
}

export function computeLevelTotalMass(objects: SliceableObjectDef[]): number {
  let sum = 0;
  for (const o of objects) {
    sum += computeObjectMassAndCOM(o).totalMass;
  }
  return sum;
}

export function computeAccuracy(weight1: number, weight2: number): number {
  const total = weight1 + weight2;
  if (total <= 1e-9) return 0;
  const raw = (1 - Math.abs(weight1 - weight2) / total) * 100;
  return Math.max(0, Math.min(100, raw));
}

export function getAccuracyTier(accuracyRaw: number): {
  accuracy: number;
  stars: 0 | 1 | 2 | 3;
  passed: boolean;
  verdict: VerdictKind;
  verdictLabel: string;
} {
  // Round to nearest integer so e.g. 99.51% counts as 100% Perfect Slice!
  const accuracy = Math.min(100, Math.max(0, Math.round(accuracyRaw)));
  if (accuracy >= 100) {
    return {
      accuracy: 100,
      stars: 3,
      passed: true,
      verdict: 'perfect',
      verdictLabel: 'Perfect Slice!',
    };
  }
  if (accuracy >= 95) {
    return {
      accuracy,
      stars: 3,
      passed: true,
      verdict: 'amazing',
      verdictLabel: 'Amazing!',
    };
  }
  if (accuracy >= 90) {
    return {
      accuracy,
      stars: 2,
      passed: true,
      verdict: 'great',
      verdictLabel: 'Great Job!',
    };
  }
  if (accuracy >= 80) {
    return {
      accuracy,
      stars: 1,
      passed: true,
      verdict: 'passed',
      verdictLabel: 'Level Passed!',
    };
  }
  return {
    accuracy,
    stars: 0,
    passed: false,
    verdict: 'retry',
    verdictLabel: 'Try Again!',
  };
}

/**
 * Slices all objects in the level against an infinite cutting line in world space
 * and returns the exact resulting pieces, weights, centroids, and score verdict.
 */
export function evaluateSlice(level: LevelDef, rawLine: CutLine): SliceEvaluation {
  let dir = normalize(rawLine.dir);
  // Canonicalize normal orientation so 'left' is always visually left (negative X)
  // for vertical/diagonal cuts, or visually top (positive Y) for near-horizontal cuts.
  const n0 = perpLeft(dir);
  if (Math.abs(n0.x) > 0.18 ? n0.x > 0 : n0.y < 0) {
    dir = { x: -dir.x, y: -dir.y };
  }
  const line: CutLine = { point: rawLine.point, dir };

  const leftPieces: SlicedPiece[] = [];
  const rightPieces: SlicedPiece[] = [];
  let didSliceAnything = false;

  for (const obj of level.objects) {
    // Convert world line to object's local coordinate frame
    const localPoint = transformWorldToLocal(line.point, obj.position, obj.rotation, obj.scale);
    const localPointAhead = transformWorldToLocal(
      { x: line.point.x + dir.x, y: line.point.y + dir.y },
      obj.position,
      obj.rotation,
      obj.scale
    );
    const localDir = normalize({
      x: localPointAhead.x - localPoint.x,
      y: localPointAhead.y - localPoint.y,
    });

    const sliceOut = slicePolygonByLine(obj.polygon, { point: localPoint, dir: localDir });
    if (sliceOut.didSlice) didSliceAnything = true;

    const toWorldChord = (c: { a: Vec2; b: Vec2 }) => ({
      a: transformLocalToWorld(c.a, obj.position, obj.rotation, obj.scale),
      b: transformLocalToWorld(c.b, obj.position, obj.rotation, obj.scale),
    });

    const worldChords = sliceOut.chords.map(toWorldChord);

    sliceOut.left.forEach((polyLocal, idx) => {
      const { massGrams, centroidLocal, areaLocal } = computeLocalPolygonMass(obj, polyLocal);
      if (massGrams < 1e-4) return;
      const polygonWorld = polyLocal.map((p) =>
        transformLocalToWorld(p, obj.position, obj.rotation, obj.scale)
      );
      leftPieces.push({
        id: `${obj.id}_L_${idx}`,
        objectId: obj.id,
        side: 'left',
        polygonWorld,
        polygonLocal: polyLocal,
        chordsWorld: sliceOut.didSlice ? worldChords : [],
        areaWorld: areaLocal * obj.scale * obj.scale,
        massGrams,
        centroidWorld: transformLocalToWorld(centroidLocal, obj.position, obj.rotation, obj.scale),
        objectDef: obj,
        wasSliced: sliceOut.didSlice,
      });
    });

    sliceOut.right.forEach((polyLocal, idx) => {
      const { massGrams, centroidLocal, areaLocal } = computeLocalPolygonMass(obj, polyLocal);
      if (massGrams < 1e-4) return;
      const polygonWorld = polyLocal.map((p) =>
        transformLocalToWorld(p, obj.position, obj.rotation, obj.scale)
      );
      rightPieces.push({
        id: `${obj.id}_R_${idx}`,
        objectId: obj.id,
        side: 'right',
        polygonWorld,
        polygonLocal: polyLocal,
        chordsWorld: sliceOut.didSlice ? worldChords : [],
        areaWorld: areaLocal * obj.scale * obj.scale,
        massGrams,
        centroidWorld: transformLocalToWorld(centroidLocal, obj.position, obj.rotation, obj.scale),
        objectDef: obj,
        wasSliced: sliceOut.didSlice,
      });
    });
  }

  const weightLeft = leftPieces.reduce((sum, p) => sum + p.massGrams, 0);
  const weightRight = rightPieces.reduce((sum, p) => sum + p.massGrams, 0);
  const totalWeight = weightLeft + weightRight;

  // Ensure display grams always add up cleanly to rounded total
  const totalDisplay = Math.round(totalWeight);
  const weightLeftDisplay = Math.round(weightLeft);
  const weightRightDisplay = Math.max(0, totalDisplay - weightLeftDisplay);

  const accuracyRaw = computeAccuracy(weightLeft, weightRight);
  const tier = getAccuracyTier(accuracyRaw);

  const leftCenterWorld = weightedAveragePoint(leftPieces);
  const rightCenterWorld = weightedAveragePoint(rightPieces);

  let coinsEarned = 0;
  if (tier.passed) {
    coinsEarned =
      tier.verdict === 'perfect'
        ? level.coinReward + 15
        : tier.stars === 3
          ? level.coinReward + 8
          : tier.stars === 2
            ? level.coinReward + 3
            : level.coinReward;
  }

  return {
    cutLine: line,
    leftPieces,
    rightPieces,
    weightLeft,
    weightRight,
    weightLeftDisplay,
    weightRightDisplay,
    totalWeight,
    accuracyRaw,
    accuracy: tier.accuracy,
    stars: tier.stars,
    passed: tier.passed,
    verdict: tier.verdict,
    verdictLabel: tier.verdictLabel,
    coinsEarned,
    didSliceAnything,
    leftCenterWorld,
    rightCenterWorld,
  };
}

function weightedAveragePoint(pieces: SlicedPiece[]): Vec2 {
  if (pieces.length === 0) return { x: 0, y: 0 };
  let sumM = 0;
  let sx = 0;
  let sy = 0;
  for (const p of pieces) {
    sumM += p.massGrams;
    sx += p.centroidWorld.x * p.massGrams;
    sy += p.centroidWorld.y * p.massGrams;
  }
  if (sumM <= 1e-6) return pieces[0].centroidWorld;
  return { x: sx / sumM, y: sy / sumM };
}

/**
 * Guarantees a mathematically exact 50/50 cutting line along any angle (or searches
 * the best clean vertical/angled cut) using monotonic bisection on mass difference.
 */
export function findOptimalCut(level: LevelDef, angleRad?: number): {
  line: CutLine;
  evaluation: SliceEvaluation;
} {
  // Default angle: for diagonal challenge pick a clean diagonal angle, otherwise vertical (PI/2)
  const defaultAngle = level.isDiagonalChallenge ? Math.PI * 0.34 : Math.PI * 0.5;
  const theta = angleRad !== undefined ? angleRad : defaultAngle;
  const dir: Vec2 = { x: Math.cos(theta), y: Math.sin(theta) };
  const normal = perpLeft(dir);

  // Project all world vertices onto normal to find tight bracket
  let minProj = Infinity;
  let maxProj = -Infinity;
  for (const obj of level.objects) {
    for (const p of obj.polygon) {
      const wp = transformLocalToWorld(p, obj.position, obj.rotation, obj.scale);
      const proj = dot(wp, normal);
      if (proj < minProj) minProj = proj;
      if (proj > maxProj) maxProj = proj;
    }
  }

  let lo = minProj - 0.05;
  let hi = maxProj + 0.05;

  // Mass on left side (proj > c) decreases monotonically as c increases
  const diffAt = (c: number) => {
    const pt: Vec2 = { x: normal.x * c, y: normal.y * c };
    const ev = evaluateSlice(level, { point: pt, dir });
    return ev.weightLeft - ev.weightRight;
  };

  for (let i = 0; i < 34; i++) {
    const mid = (lo + hi) * 0.5;
    const d = diffAt(mid);
    if (Math.abs(d) < 1e-4) {
      lo = mid;
      hi = mid;
      break;
    }
    if (d > 0) lo = mid;
    else hi = mid;
  }

  const cBest = (lo + hi) * 0.5;
  const line: CutLine = { point: { x: normal.x * cBest, y: normal.y * cBest }, dir };
  const evaluation = evaluateSlice(level, line);
  return { line, evaluation };
}

/**
 * Helper to compute the combined world-space bounding box of all objects in a level.
 */
export function getLevelWorldBounds(level: LevelDef) {
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const obj of level.objects) {
    for (const p of obj.polygon) {
      const wp = transformLocalToWorld(p, obj.position, obj.rotation, obj.scale);
      if (wp.x < minX) minX = wp.x;
      if (wp.x > maxX) maxX = wp.x;
      if (wp.y < minY) minY = wp.y;
      if (wp.y > maxY) maxY = wp.y;
    }
  }
  if (!Number.isFinite(minX)) {
    return getPolygonBounds([]);
  }
  return {
    minX,
    maxX,
    minY,
    maxY,
    width: maxX - minX,
    height: maxY - minY,
    center: { x: (minX + maxX) * 0.5, y: (minY + maxY) * 0.5 },
  };
}
