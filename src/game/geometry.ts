import type { CutChord, CutLine, Vec2 } from './types';

const EPS = 1e-6;

export function dot(a: Vec2, b: Vec2): number {
  return a.x * b.x + a.y * b.y;
}

export function sub(a: Vec2, b: Vec2): Vec2 {
  return { x: a.x - b.x, y: a.y - b.y };
}

export function add(a: Vec2, b: Vec2): Vec2 {
  return { x: a.x + b.x, y: a.y + b.y };
}

export function scaleVec(v: Vec2, s: number): Vec2 {
  return { x: v.x * s, y: v.y * s };
}

export function length(v: Vec2): number {
  return Math.hypot(v.x, v.y);
}

export function normalize(v: Vec2): Vec2 {
  const len = Math.hypot(v.x, v.y);
  if (len < 1e-12) return { x: 1, y: 0 };
  return { x: v.x / len, y: v.y / len };
}

export function perpLeft(d: Vec2): Vec2 {
  return { x: -d.y, y: d.x };
}

export function rotatePoint(p: Vec2, angle: number): Vec2 {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return { x: p.x * c - p.y * s, y: p.x * s + p.y * c };
}

export function transformLocalToWorld(
  p: Vec2,
  position: Vec2,
  rotation: number,
  scale: number
): Vec2 {
  const r = rotatePoint({ x: p.x * scale, y: p.y * scale }, rotation);
  return { x: r.x + position.x, y: r.y + position.y };
}

export function transformWorldToLocal(
  p: Vec2,
  position: Vec2,
  rotation: number,
  scale: number
): Vec2 {
  const shifted = { x: p.x - position.x, y: p.y - position.y };
  const r = rotatePoint(shifted, -rotation);
  const inv = scale > 1e-9 ? 1 / scale : 1;
  return { x: r.x * inv, y: r.y * inv };
}

export function signedArea(poly: Vec2[]): number {
  let sum = 0;
  const n = poly.length;
  for (let i = 0; i < n; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % n];
    sum += a.x * b.y - b.x * a.y;
  }
  return sum * 0.5;
}

export function polygonArea(poly: Vec2[]): number {
  return Math.abs(signedArea(poly));
}

export function ensureCCW(poly: Vec2[]): Vec2[] {
  const cleaned = cleanPolygon(poly);
  if (cleaned.length < 3) return cleaned;
  return signedArea(cleaned) < 0 ? [...cleaned].reverse() : cleaned;
}

export function cleanPolygon(poly: Vec2[], minDist = 1e-5): Vec2[] {
  const out: Vec2[] = [];
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i];
    if (out.length === 0) {
      out.push({ x: p.x, y: p.y });
    } else {
      const prev = out[out.length - 1];
      if (Math.hypot(p.x - prev.x, p.y - prev.y) > minDist) {
        out.push({ x: p.x, y: p.y });
      }
    }
  }
  while (
    out.length > 2 &&
    Math.hypot(out[0].x - out[out.length - 1].x, out[0].y - out[out.length - 1].y) <= minDist
  ) {
    out.pop();
  }
  return out;
}

export function polygonCentroid(poly: Vec2[]): Vec2 {
  const n = poly.length;
  if (n === 0) return { x: 0, y: 0 };
  if (n === 1) return { x: poly[0].x, y: poly[0].y };
  if (n === 2) {
    return { x: (poly[0].x + poly[1].x) * 0.5, y: (poly[0].y + poly[1].y) * 0.5 };
  }
  let a2 = 0;
  let cx = 0;
  let cy = 0;
  for (let i = 0; i < n; i++) {
    const p = poly[i];
    const q = poly[(i + 1) % n];
    const cross = p.x * q.y - q.x * p.y;
    a2 += cross;
    cx += (p.x + q.x) * cross;
    cy += (p.y + q.y) * cross;
  }
  if (Math.abs(a2) < 1e-10) {
    let sx = 0;
    let sy = 0;
    for (const p of poly) {
      sx += p.x;
      sy += p.y;
    }
    return { x: sx / n, y: sy / n };
  }
  return { x: cx / (3 * a2), y: cy / (3 * a2) };
}

export function getPolygonBounds(poly: Vec2[]): {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  width: number;
  height: number;
  center: Vec2;
} {
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const p of poly) {
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
  }
  if (!Number.isFinite(minX)) {
    return { minX: 0, maxX: 0, minY: 0, maxY: 0, width: 0, height: 0, center: { x: 0, y: 0 } };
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

export function pointInPolygon(p: Vec2, poly: Vec2[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x;
    const yi = poly[i].y;
    const xj = poly[j].x;
    const yj = poly[j].y;
    const intersect =
      yi > p.y !== yj > p.y &&
      p.x < ((xj - xi) * (p.y - yi)) / (yj - yi + 1e-18) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

export function signedDistanceToLine(p: Vec2, line: CutLine): number {
  const n = perpLeft(line.dir);
  return (p.x - line.point.x) * n.x + (p.y - line.point.y) * n.y;
}

interface RingVertex {
  p: Vec2;
  side: 1 | -1;
  isCross: boolean;
  /** Transition direction: true = leaving + (entering -), false = leaving - (entering +) */
  posToNeg: boolean;
  t: number;
  index: number;
}

export interface PolygonSliceOutput {
  left: Vec2[][]; // positive side (signedDist >= 0)
  right: Vec2[][]; // negative side (signedDist <= 0)
  chords: CutChord[];
  didSlice: boolean;
}

/**
 * Exact concave & convex simple polygon splitter against an infinite line.
 * Pairs sorted intersection crossings along the line chord and traces closed
 * CCW loops for both positive (left of dir) and negative (right of dir) sides.
 */
export function slicePolygonByLine(rawPoly: Vec2[], line: CutLine): PolygonSliceOutput {
  const poly = ensureCCW(rawPoly);
  if (poly.length < 3) {
    return { left: [], right: [], chords: [], didSlice: false };
  }

  const d = normalize(line.dir);
  const n = perpLeft(d);

  // Measure signed distances and deterministically jitter only if a vertex lies right on the line
  let basePoint = line.point;
  let dists = poly.map((p) => (p.x - basePoint.x) * n.x + (p.y - basePoint.y) * n.y);

  const minAbs = dists.reduce((acc, v) => Math.min(acc, Math.abs(v)), Infinity);
  if (minAbs < EPS) {
    // Shift line by a tiny fraction to eliminate grazing vertex ambiguity
    const shift = EPS * 3.7;
    basePoint = { x: line.point.x + n.x * shift, y: line.point.y + n.y * shift };
    dists = poly.map((p) => (p.x - basePoint.x) * n.x + (p.y - basePoint.y) * n.y);
  }

  let hasPos = false;
  let hasNeg = false;
  for (const s of dists) {
    if (s > 0) hasPos = true;
    else hasNeg = true;
  }

  if (!hasPos) {
    return { left: [], right: [poly], chords: [], didSlice: false };
  }
  if (!hasNeg) {
    return { left: [poly], right: [], chords: [], didSlice: false };
  }

  // Build ring of vertices with inserted exact crossing nodes
  const ring: RingVertex[] = [];
  const crossings: RingVertex[] = [];
  const count = poly.length;

  for (let i = 0; i < count; i++) {
    const j = (i + 1) % count;
    const pi = poly[i];
    const pj = poly[j];
    const si = dists[i];
    const sj = dists[j];
    const sideI: 1 | -1 = si >= 0 ? 1 : -1;

    ring.push({
      p: pi,
      side: sideI,
      isCross: false,
      posToNeg: false,
      t: 0,
      index: ring.length,
    });

    if ((si >= 0) !== (sj >= 0)) {
      const frac = si / (si - sj);
      const hit: Vec2 = {
        x: pi.x + (pj.x - pi.x) * frac,
        y: pi.y + (pj.y - pi.y) * frac,
      };
      const tVal = (hit.x - basePoint.x) * d.x + (hit.y - basePoint.y) * d.y;
      const crossNode: RingVertex = {
        p: hit,
        side: sideI,
        isCross: true,
        posToNeg: si >= 0,
        t: tVal,
        index: ring.length,
      };
      ring.push(crossNode);
      crossings.push(crossNode);
    }
  }

  // Must have even number of crossings >= 2
  if (crossings.length < 2 || crossings.length % 2 !== 0) {
    const c = polygonCentroid(poly);
    const cs = (c.x - basePoint.x) * n.x + (c.y - basePoint.y) * n.y;
    return cs >= 0
      ? { left: [poly], right: [], chords: [], didSlice: false }
      : { left: [], right: [poly], chords: [], didSlice: false };
  }

  // Sort crossings along the cut line direction and pair adjacent crossings as interior chords
  const sorted = [...crossings].sort((a, b) => a.t - b.t);
  const partner = new Map<number, number>();
  const chords: CutChord[] = [];

  for (let i = 0; i < sorted.length; i += 2) {
    const a = sorted[i];
    const b = sorted[i + 1];
    partner.set(a.index, b.index);
    partner.set(b.index, a.index);
    chords.push({ a: a.p, b: b.p });
  }

  // Trace closed loops for a given side (+1 or -1)
  const traceSide = (targetSide: 1 | -1): Vec2[][] => {
    const visited = new Set<number>();
    const results: Vec2[][] = [];
    const ringLen = ring.length;

    // Helper: when leaving a crossing along the cut chord, on targetSide=+1 we jump from posToNeg crossings;
    // on targetSide=-1 we jump from !posToNeg crossings.
    const shouldJump = (v: RingVertex): boolean => {
      if (!v.isCross) return false;
      return targetSide === 1 ? v.posToNeg : !v.posToNeg;
    };

    for (let start = 0; start < ringLen; start++) {
      const sv = ring[start];
      if (visited.has(start)) continue;
      // Start on an interior vertex belonging to targetSide or a crossing entering targetSide
      const entersTarget = sv.isCross && !shouldJump(sv);
      const isTargetVertex = !sv.isCross && sv.side === targetSide;
      if (!entersTarget && !isTargetVertex) continue;

      const loop: Vec2[] = [];
      let curr = start;
      let guard = 0;

      while (guard <= ringLen * 2 + 4) {
        guard++;
        if (visited.has(curr)) break;
        visited.add(curr);
        const node = ring[curr];
        loop.push(node.p);

        if (shouldJump(node)) {
          const pIdx = partner.get(curr);
          if (pIdx === undefined) break;
          curr = pIdx;
        } else {
          curr = (curr + 1) % ringLen;
        }
        if (curr === start) break;
      }

      const cleaned = ensureCCW(loop);
      if (cleaned.length >= 3 && polygonArea(cleaned) > 1e-6) {
        results.push(cleaned);
      }
    }

    return results;
  };

  const left = traceSide(1);
  const right = traceSide(-1);

  return {
    left,
    right,
    chords,
    didSlice: left.length > 0 && right.length > 0,
  };
}

/**
 * Simple ear-clipping triangulation for any CCW simple polygon.
 * Returns array of triangle index triples [i0, i1, i2].
 */
export function triangulatePolygon(rawPoly: Vec2[]): [number, number, number][] {
  const poly = ensureCCW(rawPoly);
  const n = poly.length;
  if (n < 3) return [];
  if (n === 3) return [[0, 1, 2]];

  const indices: number[] = [];
  for (let i = 0; i < n; i++) indices.push(i);

  const cross = (a: Vec2, b: Vec2, c: Vec2) =>
    (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);

  const ptInTri = (p: Vec2, a: Vec2, b: Vec2, c: Vec2) => {
    const c1 = cross(a, b, p);
    const c2 = cross(b, c, p);
    const c3 = cross(c, a, p);
    return c1 >= -1e-9 && c2 >= -1e-9 && c3 >= -1e-9;
  };

  const tris: [number, number, number][] = [];
  let iter = 0;
  const maxIter = n * n + 10;

  while (indices.length > 3 && iter < maxIter) {
    iter++;
    const m = indices.length;
    let earFound = false;

    for (let i = 0; i < m; i++) {
      const iPrev = indices[(i - 1 + m) % m];
      const iCurr = indices[i];
      const iNext = indices[(i + 1) % m];
      const a = poly[iPrev];
      const b = poly[iCurr];
      const c = poly[iNext];

      if (cross(a, b, c) <= 1e-10) continue;

      let hasInside = false;
      for (let j = 0; j < m; j++) {
        const idx = indices[j];
        if (idx === iPrev || idx === iCurr || idx === iNext) continue;
        if (ptInTri(poly[idx], a, b, c)) {
          hasInside = true;
          break;
        }
      }
      if (!hasInside) {
        tris.push([iPrev, iCurr, iNext]);
        indices.splice(i, 1);
        earFound = true;
        break;
      }
    }

    if (!earFound) {
      // Fallback fan for nearly collinear/degenerate edge
      const i0 = indices[0];
      for (let i = 1; i < indices.length - 1; i++) {
        tris.push([i0, indices[i], indices[i + 1]]);
      }
      indices.length = 0;
      break;
    }
  }

  if (indices.length === 3) {
    tris.push([indices[0], indices[1], indices[2]]);
  }

  return tris;
}

/**
 * Check if a finite segment from p1 to p2 meaningfully intersects polygon bounds
 * or crosses the polygon interior.
 */
export function doesSegmentHitPolygon(a: Vec2, b: Vec2, poly: Vec2[]): boolean {
  const dir = normalize(sub(b, a));
  const segLen = Math.hypot(b.x - a.x, b.y - a.y);
  if (segLen < 0.05) return false;
  const line: CutLine = { point: a, dir };
  const res = slicePolygonByLine(poly, line);
  if (!res.didSlice) return false;

  // Ensure the segment actually spans across at least one cut chord (with small tolerance)
  const pad = 0.08;
  for (const ch of res.chords) {
    const ta = dot(sub(ch.a, a), dir);
    const tb = dot(sub(ch.b, a), dir);
    const minT = Math.min(ta, tb);
    const maxT = Math.max(ta, tb);
    if (maxT >= -pad && minT <= segLen + pad) {
      return true;
    }
  }
  return false;
}
