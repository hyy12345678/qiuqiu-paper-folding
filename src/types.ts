export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface CourseTheme {
  id: 'qinglu' | 'danxia';
  skyTop: string;
  skyMid: string;
  skyBottom: string;
  fogColor: number;
  fogNear: number;
  fogFar: number;
  sunColor: number;
  sunGlow: string;
  grassTop: number;
  grassTrim: number;
  paperBody: number;
  cliffInk: number;
  mountainFar: number;
  mountainMid: number;
  mountainNear: number;
  accentRed: number;
  accentGold: number;
  lightTint: number;
  ambientSky: number;
  ambientGround: number;
}

export type IslandStyle = 'meadow' | 'stone' | 'wood' | 'pagoda' | 'stairs';

export interface IslandDef {
  id?: string;
  /** Center X, Top surface Y, Center Z */
  x: number;
  y: number;
  z: number;
  /** Width (X), Thickness (Y), Depth (Z) */
  w: number;
  h: number;
  d: number;
  style?: IslandStyle;
  /** Decorative props to auto-place on edges */
  decor?: ('pine' | 'bamboo' | 'lantern' | 'rock' | 'torii' | 'banner')[];
}

export interface MovingPlatformDef {
  x: number;
  y: number;
  z: number;
  w: number;
  h: number;
  d: number;
  /** Target offset from start */
  dx: number;
  dy: number;
  dz: number;
  speed: number;
  phase?: number;
  style?: 'ferry' | 'raft' | 'cloud';
}

export interface FoldBridgeDef {
  /** Switch ID that triggers this bridge */
  switchId: string;
  /** Starting hinge position (X, Top Y, Z) */
  x: number;
  y: number;
  z: number;
  /** Direction the bridge unfolds: '+x' | '-x' | '+z' | '-z' */
  dir: '+x' | '-x' | '+z' | '-z';
  segments: number;
  segLen: number;
  width: number;
}

export interface SwitchDef {
  id: string;
  x: number;
  y: number;
  z: number;
}

export interface FlipPanelDef {
  x: number;
  y: number;
  z: number;
  w: number;
  d: number;
  /** Group 0 = vermilion (solid on beat A), Group 1 = celadon (solid on beat B) */
  group: 0 | 1;
}

export interface BouncePadDef {
  x: number;
  y: number;
  z: number;
  power?: number;
}

export interface QuestionBlockDef {
  x: number;
  y: number;
  z: number;
  reward: 'coins' | 'feather' | 'star_burst';
  /** If true, looks like an ink-wood breakable origami brick */
  brick?: boolean;
}

export type EnemyKind = 'goomba' | 'beetle' | 'crane';

export interface EnemyDef {
  kind: EnemyKind;
  x: number;
  y: number;
  z: number;
  /** Patrol half-extent along X or Z */
  patrolX?: number;
  patrolZ?: number;
  speed?: number;
}

export interface CoinArcDef {
  /** Either a single coin or a line/arc */
  x: number;
  y: number;
  z: number;
  count?: number;
  dx?: number;
  dy?: number;
  dz?: number;
  arcH?: number;
}

export interface StarMedalDef {
  x: number;
  y: number;
  z: number;
}

export interface CourseDef {
  id: number;
  code: string;
  title: string;
  subtitle: string;
  theme: CourseTheme;
  spawn: Vec3;
  checkpoint: Vec3;
  goal: Vec3;
  /** Default camera offset relative to player */
  camOffset: Vec3;
  /** Vertical fall threshold */
  fallY: number;
  islands: IslandDef[];
  movingPlatforms: MovingPlatformDef[];
  switches: SwitchDef[];
  foldBridges: FoldBridgeDef[];
  flipPanels: FlipPanelDef[];
  bouncePads: BouncePadDef[];
  blocks: QuestionBlockDef[];
  enemies: EnemyDef[];
  coins: CoinArcDef[];
  starMedals: StarMedalDef[];
}

export interface HudSnapshot {
  courseCode: string;
  courseTitle: string;
  courseIndex: number;
  courseCount: number;
  coins: number;
  stars: [boolean, boolean, boolean];
  hp: number;
  maxHp: number;
  hasFeather: boolean;
  score: number;
  timeSec: number;
  checkpointReached: boolean;
  muted: boolean;
  phase: 'title' | 'play' | 'clear';
  clearRank?: '金印 · 绝佳' | '朱印 · 圆满' | '墨印 · 通关';
  clearFlagBonus?: number;
  promptText?: string;
}
