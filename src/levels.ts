import type { Layer } from './physics';

/** 世界配色（参照《耀西的手工世界》暖光微缩手工色调：亮青天 + 翠绿毛毡 + 暖蜜糖牛皮纸板） */
export interface Palette {
  skyTop: string;
  skyBottom: string;
  grass: number;
  dirt: number;
  backGrass: number;
  backDirt: number;
  hillNear: string;
  hillMid: string;
  hillFar: string;
  fog: string;
  sun: number;
}

export interface PlatformDef {
  /** 左下角 */
  x: number;
  y: number;
  w: number;
  h: number;
  layer?: Layer;
  /** 属于可对折的一半（对折时沿折痕镜像） */
  foldable?: boolean;
}

export interface PointDef {
  x: number;
  y: number;
  layer?: Layer;
  foldable?: boolean;
}

export interface FoldPointDef {
  x: number;
  y: number;
  type: 'flip' | 'fold';
}

export interface LevelDef {
  id: number;
  name: string;
  note: string;
  width: number;
  spawn: { x: number; y: number };
  goal: { x: number; y: number; layer?: Layer };
  palette: Palette;
  platforms: PlatformDef[];
  stars: PointDef[];
  flowers: PointDef[];
  piles: PointDef[];
  foldPoints: FoldPointDef[];
  /** art spike 折纸卡位置 */
  card?: { x: number; y: number };
}

/** 手工世界·阳光灿烂草地配色：明快晴空蓝、鲜亮春草绿、暖蜜糖牛皮纸板 */
const green: Palette = {
  skyTop: '#2cb8ff',
  skyBottom: '#d8f6ff',
  grass: 0x52d645,
  dirt: 0xecbe7a,
  backGrass: 0x8cc6e0,
  backDirt: 0xe2dccb,
  hillNear: '#58d64a',
  hillMid: '#82e668',
  hillFar: '#aef296',
  fog: '#ddf6ff',
  sun: 0xffe042,
};

/** 手工世界·暖阳蜜糖黄昏配色（L3 用） */
const sunset: Palette = {
  skyTop: '#ff964f',
  skyBottom: '#fff2c6',
  grass: 0xf2b54e,
  dirt: 0xdf9f5e,
  backGrass: 0xd4ae84,
  backDirt: 0xe4d6c0,
  hillNear: '#f5b864',
  hillMid: '#fad084',
  hillFar: '#ffe7b3',
  fog: '#ffefc8',
  sun: 0xffc642,
};

// ---------- L1 手感场：跳跃/二段跳/悬浮/吞卷/投掷 ----------
const level1: LevelDef = {
  id: 0,
  name: 'L1 手感场',
  note: '跳(空格/按住悬浮) · 二段跳 · J吞卷 · K按住瞄准松手投 · Shift冲刺',
  width: 60,
  spawn: { x: 3, y: 1 },
  goal: { x: 56, y: 1.2 },
  palette: green,
  platforms: [
    { x: 0, y: -1, w: 14, h: 1 },
    { x: 16.5, y: -1, w: 7.5, h: 1 },
    { x: 26, y: 0.8, w: 3, h: 0.5 },
    { x: 29, y: -1, w: 11, h: 1 },
    { x: 33.5, y: 0, w: 2.5, h: 1 },
    { x: 36, y: 1, w: 2.5, h: 1 },
    { x: 38.5, y: 2, w: 9.5, h: 1 },
    { x: 48, y: -1, w: 12, h: 1 },
  ],
  stars: [
    { x: 15.2, y: 1.3 },
    { x: 24.6, y: 0.7 },
    { x: 26.5, y: 2.8 },
    { x: 28.4, y: 0.7 },
    { x: 27.6, y: 4.8 },
    { x: 34.5, y: 2.3 },
    { x: 37.2, y: 3.3 },
    { x: 43, y: 5.0 },
    { x: 51, y: 1.0 },
  ],
  flowers: [
    { x: 10, y: 0.8 },
    { x: 44.5, y: 3.9 },
    { x: 57.5, y: 0.8 },
  ],
  piles: [
    { x: 5, y: 0 },
    { x: 20, y: 0 },
    { x: 42, y: 3 },
  ],
  foldPoints: [],
  card: { x: 8.5, y: 2.2 },
};

// ---------- L2 翻面找宝：对折系统·翻面 ----------
const level2: LevelDef = {
  id: 1,
  name: 'L2 翻面找宝',
  note: '走到红色折线旁按 E（触屏点大红按钮）——整张纸翻到背面找纸花与折纸星',
  width: 44,
  spawn: { x: 3, y: 1 },
  goal: { x: 39, y: 1.2, layer: 'back' },
  palette: green,
  platforms: [
    // 正面：0..20 地面 + 阶梯练习
    { x: 0, y: -1, w: 20, h: 1 },
    { x: 4, y: 1.2, w: 2.5, h: 0.4 },
    { x: 8, y: 2.2, w: 2.5, h: 0.4 },
    { x: 12, y: 3.2, w: 3, h: 0.4 },
    // 背面：19..41 地面继续 + 平台
    { x: 19, y: -1, w: 22, h: 1, layer: 'back' },
    { x: 24, y: 1.5, w: 2.5, h: 0.4, layer: 'back' },
    { x: 28, y: 2.5, w: 2.5, h: 0.4, layer: 'back' },
  ],
  stars: [
    { x: 5, y: 2.1 },
    { x: 9, y: 3.1 },
    { x: 13, y: 4.1 },
    { x: 22, y: 0.7, layer: 'back' },
    { x: 25, y: 2.9, layer: 'back' },
    { x: 27, y: 1.1, layer: 'back' },
    { x: 29, y: 3.9, layer: 'back' },
    { x: 31.5, y: 0.9, layer: 'back' },
    { x: 35, y: 1.0, layer: 'back' },
  ],
  flowers: [
    { x: 14.5, y: 4.6 },
    { x: 33, y: 0.8, layer: 'back' },
    { x: 36.5, y: 0.8, layer: 'back' },
  ],
  piles: [
    { x: 6.5, y: 0 },
    { x: 21.5, y: 0, layer: 'back' },
  ],
  foldPoints: [
    { x: 19, y: 0, type: 'flip' },
  ],
};

// ---------- L3 对折搭桥：对折系统·空间折叠 ----------
const level3: LevelDef = {
  id: 2,
  name: 'L3 对折搭桥',
  note: '断崖对面是宝物——站在红色折线上按 E，把右半张纸对折过来，平台就“折”到断崖上了',
  width: 50,
  spawn: { x: 40, y: 1 },
  goal: { x: 1.5, y: 1.2 },
  palette: sunset,
  platforms: [
    { x: 0, y: -1, w: 10, h: 1 },
    { x: 24, y: -1, w: 20, h: 1 },
    { x: 30, y: 1.6, w: 4, h: 0.5, foldable: true },
    { x: 36, y: 1.6, w: 4, h: 0.5, foldable: true },
    { x: 42, y: 2.6, w: 3, h: 0.4, foldable: true },
  ],
  stars: [
    { x: 20, y: 3.3 },
    { x: 14, y: 3.3 },
    { x: 32, y: 3.4, foldable: true },
    { x: 38, y: 3.4, foldable: true },
    { x: 43.5, y: 4.4, foldable: true },
    { x: 2, y: 0.8 },
    { x: 4, y: 1.8 },
    { x: 6.5, y: 0.8 },
  ],
  flowers: [
    { x: 2.5, y: 2.6 },
    { x: 38, y: 0.8 },
  ],
  piles: [
    { x: 40, y: 0 },
    { x: 5, y: 0 },
  ],
  foldPoints: [
    { x: 26, y: 0, type: 'fold' },
  ],
};

export const LEVELS: LevelDef[] = [level1, level2, level3];
