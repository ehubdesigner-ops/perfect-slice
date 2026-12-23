import type {
  DensityRegion,
  ObjectDecoration,
  SliceableObjectDef,
  Vec2,
} from './types';

function makeCircle(rx: number, ry: number, segments = 28): Vec2[] {
  const pts: Vec2[] = [];
  for (let i = 0; i < segments; i++) {
    const a = (i / segments) * Math.PI * 2;
    pts.push({ x: Math.cos(a) * rx, y: Math.sin(a) * ry });
  }
  return pts;
}

function makeRoundedRect(w: number, h: number, r: number, segsPerCorner = 4): Vec2[] {
  const hw = w * 0.5;
  const hh = h * 0.5;
  const rad = Math.min(r, hw * 0.9, hh * 0.9);
  const corners = [
    { cx: hw - rad, cy: hh - rad, start: 0 },
    { cx: -hw + rad, cy: hh - rad, start: Math.PI * 0.5 },
    { cx: -hw + rad, cy: -hh + rad, start: Math.PI },
    { cx: hw - rad, cy: -hh + rad, start: Math.PI * 1.5 },
  ];
  const pts: Vec2[] = [];
  for (const c of corners) {
    for (let i = 0; i <= segsPerCorner; i++) {
      const a = c.start + (i / segsPerCorner) * (Math.PI * 0.5);
      pts.push({ x: c.cx + Math.cos(a) * rad, y: c.cy + Math.sin(a) * rad });
    }
  }
  return pts;
}

function makeApple(): Vec2[] {
  const pts: Vec2[] = [];
  const n = 32;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    // Heart-like plump apple with gentle top & bottom dimples
    const sinA = Math.sin(a);
    const cosA = Math.cos(a);
    const topDimple = sinA > 0 ? Math.pow(sinA, 8) * 0.24 : 0;
    const botDimple = sinA < 0 ? Math.pow(-sinA, 6) * 0.14 : 0;
    const shoulder = 1 + 0.14 * Math.sin(a * 2 + Math.PI * 0.5) * 0.4 + 0.12 * Math.max(0, sinA);
    const rx = 1.05 * shoulder;
    const ry = 0.96 - topDimple - botDimple;
    pts.push({ x: cosA * rx, y: sinA * ry });
  }
  return pts;
}

function makeBanana(): Vec2[] {
  // Curved plump crescent banana
  const outer: Vec2[] = [];
  const inner: Vec2[] = [];
  const steps = 12;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps; // 0..1
    const angle = -0.85 + t * 1.7;
    const taper = Math.sin(t * Math.PI);
    const thickness = 0.1 + 0.34 * Math.pow(taper, 0.72);
    const centerR = 1.25;
    const cx = Math.sin(angle) * centerR * 1.2;
    const cy = -Math.cos(angle) * centerR + 0.95;
    const nx = Math.sin(angle);
    const ny = -Math.cos(angle);
    outer.push({ x: cx + nx * thickness, y: cy + ny * thickness });
    inner.push({ x: cx - nx * thickness * 0.92, y: cy - ny * thickness * 0.92 });
  }
  // Combine CCW: outer left->right, then inner right->left
  return [...outer, ...inner.reverse()];
}

function makeWatermelonWedge(): Vec2[] {
  const pts: Vec2[] = [];
  const steps = 20;
  for (let i = 0; i <= steps; i++) {
    const a = Math.PI + (i / steps) * Math.PI;
    pts.push({ x: Math.cos(a) * 1.28, y: Math.sin(a) * 1.05 + 0.38 });
  }
  return pts;
}

function makePineapple(): Vec2[] {
  const pts: Vec2[] = [];
  const n = 26;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const rx = 0.84 * (1 - 0.12 * Math.sin(a) * Math.sin(a));
    const ry = 1.04;
    pts.push({ x: Math.cos(a) * rx, y: Math.sin(a) * ry - 0.14 });
  }
  return pts;
}

function makeStrawberry(): Vec2[] {
  const pts: Vec2[] = [];
  const n = 28;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const sinA = Math.sin(a);
    const cosA = Math.cos(a);
    // Broad shoulders at top, tapered tip at bottom
    const widthFactor = 0.56 + 0.44 * ((sinA + 1) * 0.5);
    const tipRound = sinA < -0.7 ? (1 + (sinA + 0.7) * 0.35) : 1;
    const x = cosA * 1.0 * widthFactor * tipRound;
    const y = sinA * 1.04 - (sinA > 0 ? Math.pow(sinA, 6) * 0.08 : 0);
    pts.push({ x, y });
  }
  return pts;
}

function makeCarrot(): Vec2[] {
  const pts: Vec2[] = [
    { x: -1.18, y: 0.2 },
    { x: -1.04, y: 0.38 },
    { x: -0.62, y: 0.4 },
    { x: -0.1, y: 0.31 },
    { x: 0.52, y: 0.2 },
    { x: 1.12, y: 0.08 },
    { x: 1.24, y: 0.0 },
    { x: 1.12, y: -0.08 },
    { x: 0.52, y: -0.2 },
    { x: -0.1, y: -0.31 },
    { x: -0.62, y: -0.4 },
    { x: -1.04, y: -0.38 },
    { x: -1.18, y: -0.2 },
  ];
  return pts.reverse();
}

function makePotato(): Vec2[] {
  const pts: Vec2[] = [];
  const n = 26;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const bump =
      1 +
      0.11 * Math.sin(a * 2 + 0.4) +
      0.07 * Math.cos(a * 3 - 0.8) +
      0.04 * Math.sin(a * 5 + 1.1);
    pts.push({ x: Math.cos(a) * 1.12 * bump, y: Math.sin(a) * 0.72 * bump });
  }
  return pts;
}

function makeCucumber(): Vec2[] {
  const outer: Vec2[] = [];
  const inner: Vec2[] = [];
  const steps = 10;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const x = -1.28 + t * 2.56;
    const curveY = Math.sin(t * Math.PI) * 0.16 - 0.06;
    const halfH = 0.18 + 0.17 * Math.pow(Math.sin(t * Math.PI), 0.35);
    outer.push({ x, y: curveY - halfH });
    inner.push({ x, y: curveY + halfH });
  }
  return [...outer, ...inner.reverse()];
}

function makePumpkin(): Vec2[] {
  const pts: Vec2[] = [];
  const n = 36;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const lobe = 1 + 0.055 * Math.cos(a * 6);
    const dimple = Math.pow(Math.abs(Math.sin(a)), 6) * 0.14;
    pts.push({
      x: Math.cos(a) * 1.18 * lobe,
      y: Math.sin(a) * (0.86 - dimple),
    });
  }
  return pts;
}

function makeOnion(): Vec2[] {
  const pts: Vec2[] = [];
  const n = 28;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const sinA = Math.sin(a);
    const cosA = Math.cos(a);
    const spire = sinA > 0.55 ? Math.pow((sinA - 0.55) / 0.45, 2) * 0.38 : 0;
    const pinch = sinA > 0.4 ? 1 - (sinA - 0.4) * 0.72 : 1;
    pts.push({
      x: cosA * 0.94 * pinch,
      y: sinA * 0.86 + spire - 0.08,
    });
  }
  return pts;
}

function makeBranch(): Vec2[] {
  // Playful concave Y-branch silhouette
  return [
    { x: -1.25, y: -0.22 },
    { x: -0.15, y: -0.2 },
    { x: 0.7, y: -0.68 },
    { x: 1.02, y: -0.46 },
    { x: 0.25, y: 0.0 },
    { x: 1.12, y: 0.48 },
    { x: 0.88, y: 0.76 },
    { x: -0.15, y: 0.2 },
    { x: -1.25, y: 0.2 },
  ];
}

function makeGear(teeth = 8, outerR = 1.08, innerR = 0.78): Vec2[] {
  const pts: Vec2[] = [];
  const step = (Math.PI * 2) / teeth;
  for (let i = 0; i < teeth; i++) {
    const a0 = i * step;
    pts.push({ x: Math.cos(a0) * innerR, y: Math.sin(a0) * innerR });
    pts.push({ x: Math.cos(a0 + step * 0.14) * outerR, y: Math.sin(a0 + step * 0.14) * outerR });
    pts.push({ x: Math.cos(a0 + step * 0.42) * outerR, y: Math.sin(a0 + step * 0.42) * outerR });
    pts.push({ x: Math.cos(a0 + step * 0.56) * innerR, y: Math.sin(a0 + step * 0.56) * innerR });
  }
  return pts;
}

function makeBolt(): Vec2[] {
  // Heavy hex bolt silhouette (head on left, threaded shaft on right)
  return [
    { x: -1.18, y: -0.62 },
    { x: -0.42, y: -0.62 },
    { x: -0.42, y: -0.28 },
    { x: 1.18, y: -0.28 },
    { x: 1.24, y: -0.18 },
    { x: 1.24, y: 0.18 },
    { x: 1.18, y: 0.28 },
    { x: -0.42, y: 0.28 },
    { x: -0.42, y: 0.62 },
    { x: -1.18, y: 0.62 },
    { x: -1.26, y: 0.45 },
    { x: -1.26, y: -0.45 },
  ];
}

function makeLPipe(): Vec2[] {
  // Concave chunky L-shaped metal pipe
  return [
    { x: -0.98, y: -0.98 },
    { x: 0.98, y: -0.98 },
    { x: 0.98, y: -0.32 },
    { x: -0.22, y: -0.32 },
    { x: -0.22, y: 0.98 },
    { x: -0.98, y: 0.98 },
  ];
}

function makeTBeam(): Vec2[] {
  return [
    { x: -1.12, y: 0.24 },
    { x: -0.34, y: 0.24 },
    { x: -0.34, y: -0.96 },
    { x: 0.34, y: -0.96 },
    { x: 0.34, y: 0.24 },
    { x: 1.12, y: 0.24 },
    { x: 1.12, y: 0.92 },
    { x: -1.12, y: 0.92 },
  ];
}

function makeStone(): Vec2[] {
  return [
    { x: -1.08, y: -0.48 },
    { x: -0.42, y: -0.78 },
    { x: 0.56, y: -0.72 },
    { x: 1.14, y: -0.2 },
    { x: 0.92, y: 0.58 },
    { x: 0.14, y: 0.86 },
    { x: -0.72, y: 0.66 },
    { x: -1.18, y: 0.12 },
  ];
}

function makeToyStar(points = 5, outerR = 1.15, innerR = 0.54): Vec2[] {
  const pts: Vec2[] = [];
  for (let i = 0; i < points * 2; i++) {
    const a = Math.PI * 0.5 + (i / (points * 2)) * Math.PI * 2;
    const r = i % 2 === 0 ? outerR : innerR;
    pts.push({ x: Math.cos(a) * r, y: Math.sin(a) * r });
  }
  return pts;
}

function makeToyDuck(): Vec2[] {
  // Cute stylized rubber duck side silhouette
  return [
    { x: -1.05, y: -0.48 },
    { x: -0.42, y: -0.76 },
    { x: 0.48, y: -0.76 },
    { x: 1.0, y: -0.42 },
    { x: 1.12, y: 0.04 },
    { x: 0.72, y: 0.08 },
    { x: 0.48, y: 0.16 },
    { x: 0.48, y: 0.48 },
    { x: 0.36, y: 0.78 },
    { x: 0.02, y: 0.88 },
    { x: -0.32, y: 0.76 },
    { x: -0.36, y: 0.42 },
    { x: -0.22, y: 0.2 },
    { x: -0.78, y: 0.28 },
    { x: -1.14, y: 0.02 },
  ];
}

function makeCheese(): Vec2[] {
  return [
    { x: -1.18, y: -0.62 },
    { x: 1.18, y: -0.62 },
    { x: 1.12, y: 0.56 },
    { x: -1.18, y: 0.04 },
  ];
}

function makeCrystal(): Vec2[] {
  return [
    { x: -0.65, y: -0.92 },
    { x: 0.42, y: -0.82 },
    { x: 1.12, y: -0.14 },
    { x: 0.62, y: 0.88 },
    { x: -0.14, y: 1.06 },
    { x: -0.98, y: 0.38 },
    { x: -1.06, y: -0.36 },
  ];
}

function makeUArch(): Vec2[] {
  return [
    { x: -1.06, y: -0.82 },
    { x: 1.06, y: -0.82 },
    { x: 1.06, y: 0.88 },
    { x: 0.44, y: 0.88 },
    { x: 0.44, y: -0.12 },
    { x: -0.44, y: -0.12 },
    { x: -0.44, y: 0.88 },
    { x: -1.06, y: 0.88 },
  ];
}

function makeSteppedWedge(): Vec2[] {
  return [
    { x: -1.2, y: -0.78 },
    { x: 1.2, y: -0.78 },
    { x: 1.2, y: -0.16 },
    { x: 0.42, y: -0.16 },
    { x: 0.42, y: 0.36 },
    { x: -0.36, y: 0.36 },
    { x: -0.36, y: 0.86 },
    { x: -1.2, y: 0.86 },
  ];
}

function makeCrescent(): Vec2[] {
  const outer: Vec2[] = [];
  const inner: Vec2[] = [];
  const steps = 16;
  for (let i = 0; i <= steps; i++) {
    const a = -Math.PI * 0.72 + (i / steps) * Math.PI * 1.44;
    outer.push({ x: Math.cos(a) * 1.12, y: Math.sin(a) * 1.12 });
    inner.push({ x: Math.cos(a) * 0.64 + 0.38, y: Math.sin(a) * 0.86 });
  }
  return [...outer, ...inner.reverse()];
}

function makeLightning(): Vec2[] {
  return [
    { x: -0.38, y: 1.12 },
    { x: 0.56, y: 1.12 },
    { x: 0.08, y: 0.24 },
    { x: 0.86, y: 0.24 },
    { x: -0.46, y: -1.12 },
    { x: -0.06, y: -0.16 },
    { x: -0.82, y: -0.16 },
  ];
}

export type ObjectTemplateKey =
  | 'apple'
  | 'orange'
  | 'watermelon'
  | 'pumpkin'
  | 'banana'
  | 'carrot'
  | 'strawberry'
  | 'cucumber'
  | 'potato'
  | 'onion'
  | 'pineapple'
  | 'wood_log'
  | 'wood_plank'
  | 'wood_branch'
  | 'wood_block'
  | 'metal_gear'
  | 'metal_bolt'
  | 'metal_pipe'
  | 'metal_block'
  | 'stone'
  | 'toy_duck'
  | 'toy_star'
  | 'cheese'
  | 'crystal'
  | 't_beam'
  | 'u_arch'
  | 'stepped_wedge'
  | 'crescent'
  | 'lightning'
  | 'mixed_block';

export interface ObjectBuildOptions {
  id?: string;
  position?: Vec2;
  rotation?: number;
  scale?: number;
  densityRegions?: DensityRegion[];
  nameOverride?: string;
  baseDensity?: number;
  depth?: number;
  extraDecorations?: ObjectDecoration[];
}

export function createObject(
  key: ObjectTemplateKey,
  opts: ObjectBuildOptions = {}
): SliceableObjectDef {
  const id = opts.id ?? `${key}_0`;
  const position = opts.position ?? { x: 0, y: 0 };
  const rotation = opts.rotation ?? 0;
  const scale = opts.scale ?? 1;
  const densityRegions = opts.densityRegions;

  const base = getTemplate(key);
  return {
    ...base,
    id,
    name: opts.nameOverride ?? base.name,
    position,
    rotation,
    scale,
    depth: opts.depth ?? base.depth,
    baseDensity: opts.baseDensity ?? base.baseDensity,
    densityRegions,
    decorations: [...(base.decorations ?? []), ...(opts.extraDecorations ?? [])],
  };
}

function getTemplate(key: ObjectTemplateKey): Omit<
  SliceableObjectDef,
  'id' | 'position' | 'rotation' | 'scale'
> {
  switch (key) {
    case 'apple':
      return {
        name: 'Apple',
        material: 'apple',
        category: 'fruit',
        polygon: makeApple(),
        depth: 0.72,
        baseDensity: 90,
        outerColor: '#ef4444',
        accentColor: '#b91c1c',
        innerColor: '#fef3c7',
        innerAccentColor: '#78350f',
        roughness: 0.24,
        metalness: 0.02,
        clearcoat: 0.65,
        decorations: [
          { kind: 'stem', pos: { x: 0.0, y: 0.78 }, rot: -0.14, scale: 1 },
          { kind: 'leaf', pos: { x: 0.22, y: 0.9 }, rot: 0.55, scale: 1, color: '#22c55e' },
        ],
      };

    case 'orange':
      return {
        name: 'Orange',
        material: 'orange',
        category: 'fruit',
        polygon: makeCircle(1.0, 0.96, 30),
        depth: 0.74,
        baseDensity: 95,
        outerColor: '#fb923c',
        accentColor: '#ea580c',
        innerColor: '#fed7aa',
        innerAccentColor: '#f97316',
        roughness: 0.45,
        metalness: 0.0,
        clearcoat: 0.22,
        decorations: [
          { kind: 'stem', pos: { x: 0, y: 0.95 }, rot: 0.1, scale: 0.72 },
          { kind: 'leaf', pos: { x: 0.18, y: 1.02 }, rot: 0.48, scale: 0.85, color: '#16a34a' },
        ],
      };

    case 'watermelon':
      return {
        name: 'Watermelon',
        material: 'watermelon',
        category: 'fruit',
        polygon: makeWatermelonWedge(),
        depth: 0.68,
        baseDensity: 120,
        outerColor: '#16a34a',
        accentColor: '#14532d',
        innerColor: '#fb4f68',
        innerAccentColor: '#1f1629',
        roughness: 0.26,
        metalness: 0.02,
        clearcoat: 0.55,
      };

    case 'pumpkin':
      return {
        name: 'Pumpkin',
        material: 'pumpkin',
        category: 'vegetable',
        polygon: makePumpkin(),
        depth: 0.76,
        baseDensity: 110,
        outerColor: '#f97316',
        accentColor: '#c2410c',
        innerColor: '#fde68a',
        innerAccentColor: '#f59e0b',
        roughness: 0.48,
        metalness: 0.0,
        clearcoat: 0.18,
        decorations: [
          { kind: 'pumpkin_stem', pos: { x: 0, y: 0.86 }, rot: -0.08, scale: 1.1 },
        ],
      };

    case 'banana':
      return {
        name: 'Banana',
        material: 'banana',
        category: 'fruit',
        polygon: makeBanana(),
        depth: 0.58,
        baseDensity: 88,
        outerColor: '#facc15',
        accentColor: '#ca8a04',
        innerColor: '#fef9c3',
        innerAccentColor: '#d97706',
        roughness: 0.36,
        metalness: 0.0,
        clearcoat: 0.25,
        decorations: [
          { kind: 'banana_tip', pos: { x: -1.16, y: 0.08 }, rot: 0.82, scale: 0.9 },
          { kind: 'banana_tip', pos: { x: 1.16, y: 0.08 }, rot: -0.82, scale: 0.8 },
        ],
      };

    case 'carrot':
      return {
        name: 'Carrot',
        material: 'carrot',
        category: 'vegetable',
        polygon: makeCarrot(),
        depth: 0.56,
        baseDensity: 105,
        outerColor: '#fb7a28',
        accentColor: '#c2410c',
        innerColor: '#fdba74',
        innerAccentColor: '#ea580c',
        roughness: 0.56,
        metalness: 0.0,
        decorations: [
          { kind: 'carrot_tuft', pos: { x: -1.2, y: 0 }, rot: Math.PI * 0.5, scale: 1.05 },
        ],
      };

    case 'strawberry':
      return {
        name: 'Strawberry',
        material: 'strawberry',
        category: 'fruit',
        polygon: makeStrawberry(),
        depth: 0.62,
        baseDensity: 86,
        outerColor: '#f43f5e',
        accentColor: '#fde047',
        innerColor: '#fecdd3',
        innerAccentColor: '#e11d48',
        roughness: 0.28,
        metalness: 0.0,
        clearcoat: 0.5,
        decorations: [{ kind: 'berry_cap', pos: { x: 0, y: 0.9 }, rot: 0, scale: 1.05 }],
      };

    case 'cucumber':
      return {
        name: 'Cucumber',
        material: 'cucumber',
        category: 'vegetable',
        polygon: makeCucumber(),
        depth: 0.56,
        baseDensity: 95,
        outerColor: '#15803d',
        accentColor: '#4ade80',
        innerColor: '#d9f99d',
        innerAccentColor: '#84cc16',
        roughness: 0.34,
        metalness: 0.0,
        clearcoat: 0.3,
      };

    case 'potato':
      return {
        name: 'Potato',
        material: 'potato',
        category: 'vegetable',
        polygon: makePotato(),
        depth: 0.68,
        baseDensity: 118,
        outerColor: '#c69362',
        accentColor: '#8d5b33',
        innerColor: '#fef3c7',
        innerAccentColor: '#d6a56d',
        roughness: 0.85,
        metalness: 0.0,
      };

    case 'onion':
      return {
        name: 'Onion',
        material: 'onion',
        category: 'vegetable',
        polygon: makeOnion(),
        depth: 0.68,
        baseDensity: 98,
        outerColor: '#c084fc',
        accentColor: '#7e22ce',
        innerColor: '#f5f3ff',
        innerAccentColor: '#a855f7',
        roughness: 0.35,
        metalness: 0.0,
        clearcoat: 0.3,
        decorations: [{ kind: 'onion_tip', pos: { x: 0, y: 1.15 }, rot: 0, scale: 0.8 }],
      };

    case 'pineapple':
      return {
        name: 'Pineapple',
        material: 'pineapple',
        category: 'fruit',
        polygon: makePineapple(),
        depth: 0.68,
        baseDensity: 115,
        outerColor: '#eab308',
        accentColor: '#a16207',
        innerColor: '#fef08a',
        innerAccentColor: '#ca8a04',
        roughness: 0.58,
        metalness: 0.0,
        decorations: [{ kind: 'crown', pos: { x: 0, y: 0.86 }, rot: 0, scale: 1.08 }],
      };

    case 'wood_log':
      return {
        name: 'Oak Log',
        material: 'wood_log',
        category: 'wood',
        polygon: makeCircle(0.98, 0.94, 24),
        depth: 0.82,
        baseDensity: 135,
        outerColor: '#92400e',
        accentColor: '#5c2808',
        innerColor: '#deb887',
        innerAccentColor: '#a16207',
        roughness: 0.82,
        metalness: 0.0,
      };

    case 'wood_plank':
      return {
        name: 'Wood Plank',
        material: 'wood_plank',
        category: 'wood',
        polygon: makeRoundedRect(2.55, 0.72, 0.14),
        depth: 0.52,
        baseDensity: 125,
        outerColor: '#b47441',
        accentColor: '#7c451c',
        innerColor: '#f3d5a5',
        innerAccentColor: '#b47441',
        roughness: 0.76,
        metalness: 0.0,
      };

    case 'wood_branch':
      return {
        name: 'Branch',
        material: 'wood_branch',
        category: 'wood',
        polygon: makeBranch(),
        depth: 0.48,
        baseDensity: 130,
        outerColor: '#8b5a2b',
        accentColor: '#4e2f12',
        innerColor: '#e6c89c',
        innerAccentColor: '#9c6b3b',
        roughness: 0.84,
        metalness: 0.0,
      };

    case 'wood_block':
      return {
        name: 'Cedar Block',
        material: 'wood_block',
        category: 'wood',
        polygon: makeRoundedRect(1.86, 1.48, 0.2),
        depth: 0.68,
        baseDensity: 138,
        outerColor: '#c27b43',
        accentColor: '#854d0e',
        innerColor: '#f6d8ae',
        innerAccentColor: '#a16207',
        roughness: 0.74,
        metalness: 0.0,
      };

    case 'metal_gear':
      return {
        name: 'Steel Gear',
        material: 'metal_gear',
        category: 'metal',
        polygon: makeGear(8, 1.1, 0.78),
        depth: 0.46,
        baseDensity: 215,
        outerColor: '#94a3b8',
        accentColor: '#475569',
        innerColor: '#e2e8f0',
        innerAccentColor: '#64748b',
        roughness: 0.26,
        metalness: 0.86,
        clearcoat: 0.4,
        decorations: [{ kind: 'gear_hole', pos: { x: 0, y: 0 }, scale: 1 }],
      };

    case 'metal_bolt':
      return {
        name: 'Iron Bolt',
        material: 'metal_bolt',
        category: 'metal',
        polygon: makeBolt(),
        depth: 0.56,
        baseDensity: 230,
        outerColor: '#64748b',
        accentColor: '#334155',
        innerColor: '#cbd5e1',
        innerAccentColor: '#475569',
        roughness: 0.24,
        metalness: 0.88,
        clearcoat: 0.35,
      };

    case 'metal_pipe':
      return {
        name: 'Copper Pipe',
        material: 'metal_pipe',
        category: 'metal',
        polygon: makeLPipe(),
        depth: 0.58,
        baseDensity: 210,
        outerColor: '#d97757',
        accentColor: '#9a3412',
        innerColor: '#fed7aa',
        innerAccentColor: '#b45309',
        roughness: 0.25,
        metalness: 0.84,
        clearcoat: 0.35,
      };

    case 'metal_block':
      return {
        name: 'Ingot',
        material: 'metal_block',
        category: 'metal',
        polygon: makeRoundedRect(2.1, 1.24, 0.16),
        depth: 0.62,
        baseDensity: 245,
        outerColor: '#cbd5e1',
        accentColor: '#64748b',
        innerColor: '#f1f5f9',
        innerAccentColor: '#475569',
        roughness: 0.22,
        metalness: 0.9,
        clearcoat: 0.45,
      };

    case 'stone':
      return {
        name: 'Granite',
        material: 'stone',
        category: 'other',
        polygon: makeStone(),
        depth: 0.7,
        baseDensity: 195,
        outerColor: '#9ca3af',
        accentColor: '#4b5563',
        innerColor: '#e5e7eb',
        innerAccentColor: '#6b7280',
        roughness: 0.88,
        metalness: 0.05,
      };

    case 'toy_duck':
      return {
        name: 'Toy Duck',
        material: 'toy_duck',
        category: 'other',
        polygon: makeToyDuck(),
        depth: 0.64,
        baseDensity: 82,
        outerColor: '#fde047',
        accentColor: '#eab308',
        innerColor: '#fef9c3',
        innerAccentColor: '#f59e0b',
        roughness: 0.22,
        metalness: 0.0,
        clearcoat: 0.75,
        decorations: [
          { kind: 'duck_eye', pos: { x: 0.24, y: 0.56 }, scale: 1 },
          { kind: 'duck_beak', pos: { x: 0.52, y: 0.44 }, scale: 1 },
        ],
      };

    case 'toy_star':
      return {
        name: 'Toy Star',
        material: 'toy_star',
        category: 'other',
        polygon: makeToyStar(5, 1.18, 0.56),
        depth: 0.54,
        baseDensity: 92,
        outerColor: '#facc15',
        accentColor: '#f59e0b',
        innerColor: '#fef3c7',
        innerAccentColor: '#eab308',
        roughness: 0.2,
        metalness: 0.12,
        clearcoat: 0.8,
      };

    case 'cheese':
      return {
        name: 'Cheese',
        material: 'cheese',
        category: 'other',
        polygon: makeCheese(),
        depth: 0.64,
        baseDensity: 105,
        outerColor: '#fbbf24',
        accentColor: '#d97706',
        innerColor: '#fde68a',
        innerAccentColor: '#f59e0b',
        roughness: 0.52,
        metalness: 0.0,
        clearcoat: 0.18,
      };

    case 'crystal':
      return {
        name: 'Crystal',
        material: 'crystal',
        category: 'other',
        polygon: makeCrystal(),
        depth: 0.62,
        baseDensity: 175,
        outerColor: '#38bdf8',
        accentColor: '#0284c7',
        innerColor: '#e0f2fe',
        innerAccentColor: '#0ea5e9',
        roughness: 0.12,
        metalness: 0.18,
        clearcoat: 0.95,
      };

    case 't_beam':
      return {
        name: 'T-Beam',
        material: 'metal_block',
        category: 'metal',
        polygon: makeTBeam(),
        depth: 0.56,
        baseDensity: 195,
        outerColor: '#60a5fa',
        accentColor: '#1d4ed8',
        innerColor: '#dbeafe',
        innerAccentColor: '#2563eb',
        roughness: 0.3,
        metalness: 0.72,
        clearcoat: 0.35,
      };

    case 'u_arch':
      return {
        name: 'Arch Block',
        material: 'wood_block',
        category: 'wood',
        polygon: makeUArch(),
        depth: 0.58,
        baseDensity: 135,
        outerColor: '#f472b6',
        accentColor: '#be185d',
        innerColor: '#fce7f3',
        innerAccentColor: '#ec4899',
        roughness: 0.36,
        metalness: 0.04,
        clearcoat: 0.45,
      };

    case 'stepped_wedge':
      return {
        name: 'Step Block',
        material: 'mixed_block',
        category: 'other',
        polygon: makeSteppedWedge(),
        depth: 0.6,
        baseDensity: 145,
        outerColor: '#34d399',
        accentColor: '#059669',
        innerColor: '#d1fae5',
        innerAccentColor: '#10b981',
        roughness: 0.34,
        metalness: 0.08,
        clearcoat: 0.45,
      };

    case 'crescent':
      return {
        name: 'Crescent',
        material: 'toy_star',
        category: 'other',
        polygon: makeCrescent(),
        depth: 0.58,
        baseDensity: 112,
        outerColor: '#a78bfa',
        accentColor: '#6d28d9',
        innerColor: '#ede9fe',
        innerAccentColor: '#7c3aed',
        roughness: 0.25,
        metalness: 0.14,
        clearcoat: 0.7,
      };

    case 'lightning':
      return {
        name: 'Bolt Shard',
        material: 'crystal',
        category: 'other',
        polygon: makeLightning(),
        depth: 0.52,
        baseDensity: 140,
        outerColor: '#fbbf24',
        accentColor: '#d97706',
        innerColor: '#fef3c7',
        innerAccentColor: '#f59e0b',
        roughness: 0.18,
        metalness: 0.25,
        clearcoat: 0.85,
      };

    case 'mixed_block':
      return {
        name: 'Hybrid Block',
        material: 'mixed_block',
        category: 'wood',
        polygon: makeRoundedRect(2.2, 1.32, 0.18),
        depth: 0.62,
        baseDensity: 120,
        outerColor: '#d97706',
        accentColor: '#92400e',
        innerColor: '#fef3c7',
        innerAccentColor: '#b45309',
        roughness: 0.62,
        metalness: 0.08,
      };
  }
}
