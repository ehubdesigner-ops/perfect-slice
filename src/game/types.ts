export interface Vec2 {
  x: number;
  y: number;
}

export interface CutLine {
  point: Vec2;
  /** Unit direction vector along the cut line */
  dir: Vec2;
}

export interface CutChord {
  a: Vec2;
  b: Vec2;
}

export type MaterialKind =
  | 'apple'
  | 'banana'
  | 'watermelon'
  | 'orange'
  | 'pineapple'
  | 'strawberry'
  | 'carrot'
  | 'potato'
  | 'cucumber'
  | 'pumpkin'
  | 'onion'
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
  | 'mixed_block';

export type ObjectCategory = 'fruit' | 'vegetable' | 'wood' | 'metal' | 'other';

export interface CircleDensityRegion {
  kind: 'circle';
  center: Vec2; // local object coordinates
  radius: number;
  /** Additive density delta (added on top of baseDensity). E.g. +2.5 means heavy core */
  extraDensity: number;
  label?: string;
  color: string;
  rimColor?: string;
  visual?: 'lead' | 'iron' | 'gold' | 'knot' | 'seed_core' | 'stone_inlay';
}

export interface GradientDensityRegion {
  kind: 'gradient';
  /** Unit direction toward heavier side in local object coordinates */
  dir: Vec2;
  /** Extra density at the max extreme along dir */
  minExtra: number;
  maxExtra: number;
  /** Reference span along dir in local coords */
  minProj: number;
  maxProj: number;
  color: string;
  visual?: 'dense_band' | 'weighted_tint';
}

export interface HalfPlaneDensityRegion {
  kind: 'half_plane';
  point: Vec2;
  normal: Vec2; // points toward the heavier side
  extraDensity: number;
  color: string;
  rimColor?: string;
  visual?: 'metal_plate' | 'stone_cap' | 'dense_wood';
}

export type DensityRegion =
  | CircleDensityRegion
  | GradientDensityRegion
  | HalfPlaneDensityRegion;

export interface ObjectDecoration {
  kind:
    | 'stem'
    | 'leaf'
    | 'crown'
    | 'berry_cap'
    | 'carrot_tuft'
    | 'rib_line'
    | 'bolt_hole'
    | 'gear_hole'
    | 'duck_eye'
    | 'duck_beak'
    | 'onion_tip'
    | 'wood_ring'
    | 'pipe_hole'
    | 'rivet'
    | 'pumpkin_stem'
    | 'banana_tip';
  pos: Vec2; // local coordinates
  rot?: number; // radians
  scale?: number;
  color?: string;
  zOffset?: number;
}

export interface SliceableObjectDef {
  id: string;
  name: string;
  material: MaterialKind;
  category: ObjectCategory;
  /** Simple CCW polygon outline in local coordinates (world units ~ 1.0–3.2 span) */
  polygon: Vec2[];
  /** Extrusion thickness along Z */
  depth: number;
  /** Base density in grams per cubic world unit (calibrated so displayed weights feel natural, e.g. 120g–850g) */
  baseDensity: number;
  /** Optional internal weight regions (shifted center of mass!) */
  densityRegions?: DensityRegion[];
  /** Visual 3D accents mounted on the object that ride along with whichever side their anchor falls on */
  decorations?: ObjectDecoration[];
  /** Outer shell base color */
  outerColor: string;
  /** Outer secondary pattern color */
  accentColor: string;
  /** Inner flesh / cut face base color */
  innerColor: string;
  /** Inner secondary pattern color */
  innerAccentColor: string;
  /** Material surface feel */
  roughness: number;
  metalness: number;
  clearcoat?: number;
  /** Placement in world space */
  position: Vec2;
  /** Rotation in radians around Z */
  rotation: number;
  /** Uniform scale */
  scale: number;
}

export type WorldTheme = 'orchard' | 'garden' | 'workshop' | 'foundry' | 'gallery';

export interface LevelDef {
  level: number;
  title: string;
  chapter: string;
  theme: WorldTheme;
  /** Short diegetic hint shown beneath 50%/50% indicator */
  subtitle: string;
  /** Whether the level features uneven internal weight distribution */
  hasUnevenWeight: boolean;
  /** Whether the challenge benefits from a diagonal cut */
  isDiagonalChallenge?: boolean;
  /** Objects in this level */
  objects: SliceableObjectDef[];
  /** Optional target accuracy note (passing is always >= 80%) */
  coinReward: number;
}

export interface SlicedPiece {
  id: string;
  objectId: string;
  side: 'left' | 'right';
  /** World-space polygon vertices (CCW) */
  polygonWorld: Vec2[];
  /** Local-space polygon vertices (CCW, before object transform) */
  polygonLocal: Vec2[];
  /** Cut chords in world space that lie on the slice line */
  chordsWorld: CutChord[];
  areaWorld: number;
  massGrams: number;
  centroidWorld: Vec2;
  objectDef: SliceableObjectDef;
  wasSliced: boolean;
}

export type VerdictKind = 'perfect' | 'amazing' | 'great' | 'passed' | 'retry';

export interface SliceEvaluation {
  cutLine: CutLine;
  leftPieces: SlicedPiece[];
  rightPieces: SlicedPiece[];
  weightLeft: number; // grams (rounded display + raw)
  weightRight: number;
  weightLeftDisplay: number;
  weightRightDisplay: number;
  totalWeight: number;
  /** Exact formula: (1 - |w1 - w2| / (w1 + w2)) * 100 */
  accuracyRaw: number;
  /** Display integer percentage (0–100) */
  accuracy: number;
  stars: 0 | 1 | 2 | 3;
  passed: boolean;
  verdict: VerdictKind;
  verdictLabel: string;
  coinsEarned: number;
  didSliceAnything: boolean;
  leftCenterWorld: Vec2;
  rightCenterWorld: Vec2;
}

export type GameScreen = 'title' | 'playing' | 'paused' | 'levels' | 'result';

export interface LevelProgress {
  stars: 0 | 1 | 2 | 3;
  bestAccuracy: number;
  completed: boolean;
}

export interface SaveData {
  highestUnlocked: number;
  coins: number;
  muted: boolean;
  levels: Record<number, LevelProgress>;
}
