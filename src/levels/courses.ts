import type { CourseDef, CourseTheme } from '../types';

/** 第一卷主题：青绿山水折纸晴日（暖白宣纸天 + 石绿草坪 + 朱砂印红点睛） */
const QINGLU_THEME: CourseTheme = {
  id: 'qinglu',
  skyTop: '#a7cdd1',
  skyMid: '#dfece7',
  skyBottom: '#f5efe0',
  fogColor: 0xe9eee6,
  fogNear: 48,
  fogFar: 138,
  sunColor: 0xe34b3b,
  sunGlow: 'rgba(240, 128, 92, 0.42)',
  grassTop: 0x62ab82,
  grassTrim: 0x3b7d64,
  paperBody: 0xf4ecd9,
  cliffInk: 0x5c727a,
  mountainFar: 0xb6c8c9,
  mountainMid: 0x80a1a2,
  mountainNear: 0x538277,
  accentRed: 0xe03e32,
  accentGold: 0xf5bc38,
  lightTint: 0xfff8ea,
  ambientSky: 0xedf6f4,
  ambientGround: 0xdccbb0,
};

/** 第二卷主题：丹霞秋墨翻折阁（暖杏宣纸霞天 + 霜枫丹绿 + 金箔墨阁） */
const DANXIA_THEME: CourseTheme = {
  id: 'danxia',
  skyTop: '#d89b78',
  skyMid: '#f2d8bd',
  skyBottom: '#f8efe0',
  fogColor: 0xf3e4d0,
  fogNear: 46,
  fogFar: 135,
  sunColor: 0xd9382c,
  sunGlow: 'rgba(244, 152, 84, 0.50)',
  grassTop: 0xd47d4e,
  grassTrim: 0x9c4d32,
  paperBody: 0xf6ebd6,
  cliffInk: 0x6d585c,
  mountainFar: 0xd8b7a5,
  mountainMid: 0xb08276,
  mountainNear: 0x7c5454,
  accentRed: 0xdc372d,
  accentGold: 0xf7c33c,
  lightTint: 0xffe8cb,
  ambientSky: 0xfcead6,
  ambientGround: 0xc9a88c,
};

/**
 * 第一卷 · 1-1 青绿折纸原（Super Mario 3D Land 经典起手箱庭闯关！）
 * 节奏设计：
 * 1. 起点平岛：熟悉 3D 跑跳、顶朱印问号箱（拿到纸鹤强化羽！）、踩墨团小妖
 * 2. 阶梯高台与第一枚大星印（侧道纵深探索）
 * 3. 朱砂印章机关：踩下印章，4 节折纸长桥在 3D 空间咔哒咔哒逐节翻折展开！
 * 4. 中途朱印存档旗 + 荷叶弹簧跳台 + 空中巡逻纸鹤垫脚拿第二枚大星印
 * 5. 移动画卷折纸舟横渡云谷 + 折纸甲虫踢壳清怪
 * 6. 经典马力欧3D大陆阶梯冲刺 -> 高跃抓住终点朱砂牌坊旗杆！（高处藏有第三枚大星印）
 */
const COURSE_1: CourseDef = {
  id: 0,
  code: '第一卷 · 1-1',
  title: '青绿折纸原',
  subtitle: 'WASD 移动 · 空格跳/长按纸翼滑翔 · J翻滚 · C下压砸地 · Q/E微调视角',
  theme: QINGLU_THEME,
  spawn: { x: 0, y: 0.6, z: 0 },
  checkpoint: { x: 35.5, y: 2.0, z: -2.0 },
  goal: { x: 74.5, y: 2.0, z: 0 },
  camOffset: { x: -4.2, y: 9.8, z: 14.5 },
  fallY: -12,
  islands: [
    // 1. 起点青绿大浮岛
    { x: 2.5, y: 0, z: 0, w: 12, h: 2.2, d: 8.5, style: 'meadow', decor: ['pine', 'lantern', 'torii'] },
    // 2. 右前纵深小岛（通向第一枚星印的立体支路）
    { x: 13.5, y: 1.1, z: -1.8, w: 6.5, h: 2.0, d: 7.5, style: 'meadow', decor: ['bamboo', 'pine'] },
    // 2b. 高处折纸石台（第一枚金色大星印！）
    { x: 14.0, y: 3.1, z: -6.8, w: 4.0, h: 1.6, d: 3.6, style: 'stone', decor: ['lantern'] },
    // 3. 朱砂开关台（前方是峡谷，踩下开关翻折出 3D 纸桥！）
    { x: 21.8, y: 1.1, z: -0.5, w: 5.5, h: 2.0, d: 6.8, style: 'stone', decor: ['pine'] },
    // 4. 折纸桥对岸 · 中途朱印存档岛
    { x: 36.2, y: 2.0, z: -0.5, w: 9.2, h: 2.4, d: 8.4, style: 'meadow', decor: ['pine', 'lantern', 'bamboo'] },
    // 5. 荷叶弹跳高台岛（纵深拐弯！）
    { x: 46.8, y: 5.2, z: -3.2, w: 7.2, h: 2.2, d: 6.8, style: 'pagoda', decor: ['lantern', 'bamboo'] },
    // 6. 纸舟落脚岛（带甲虫敌人与奖励问号箱）
    { x: 58.2, y: 2.0, z: 0, w: 9.2, h: 2.2, d: 8.0, style: 'meadow', decor: ['pine', 'bamboo'] },
    // 7. 经典马力欧 3D 大陆终点阶梯 + 牌坊旗杆岛
    { x: 65.2, y: 2.9, z: 0, w: 2.0, h: 1.5, d: 4.4, style: 'stairs' },
    { x: 67.1, y: 4.0, z: 0, w: 2.0, h: 2.6, d: 4.4, style: 'stairs' },
    { x: 69.0, y: 5.1, z: 0, w: 2.0, h: 3.7, d: 4.4, style: 'stairs' },
    { x: 75.2, y: 2.0, z: 0, w: 10.5, h: 2.6, d: 9.0, style: 'stone', decor: ['pine', 'lantern'] },
  ],
  movingPlatforms: [
    // 横渡云谷的折纸画舟（从高台岛斜渡到甲虫岛）
    { x: 51.0, y: 2.3, z: -1.6, w: 3.6, h: 0.55, d: 3.2, dx: 2.4, dy: 0.4, dz: 1.6, speed: 1.15, style: 'ferry' },
  ],
  switches: [
    { id: 'bridge_1', x: 22.8, y: 1.1, z: -0.5 },
  ],
  foldBridges: [
    // 沿 +X 方向从 x=24.6 逐节展开 4 节折纸长桥直达 x=31.8！
    { switchId: 'bridge_1', x: 24.55, y: 1.55, z: -0.5, dir: '+x', segments: 4, segLen: 1.85, width: 3.4 },
  ],
  flipPanels: [],
  bouncePads: [
    // 存档岛东侧折纸莲花弹簧，一跃登上高处丹阁岛
    { x: 40.0, y: 2.0, z: -2.6, power: 21.5 },
  ],
  blocks: [
    // 起点教学问号箱组（中间箱藏纸鹤强化羽！）
    { x: 3.2, y: 2.9, z: 0, reward: 'coins' },
    { x: 4.5, y: 2.9, z: 0, reward: 'feather' },
    { x: 5.8, y: 2.9, z: 0, reward: 'coins', brick: true },
    // 存档岛问号箱
    { x: 34.5, y: 4.9, z: 1.4, reward: 'coins' },
    { x: 35.8, y: 4.9, z: 1.4, reward: 'feather' },
    // 甲虫岛砖块组
    { x: 57.5, y: 4.9, z: -1.8, reward: 'coins', brick: true },
    { x: 58.8, y: 4.9, z: -1.8, reward: 'star_burst' },
  ],
  enemies: [
    { kind: 'goomba', x: 6.4, y: 0, z: 1.8, patrolX: 2.2, speed: 2.1 },
    { kind: 'goomba', x: 14.0, y: 1.1, z: -0.8, patrolZ: 2.0, speed: 2.2 },
    { kind: 'goomba', x: 37.8, y: 2.0, z: 1.5, patrolX: 2.2, speed: 2.4 },
    // 空中巡逻折纸鹤（位于丹阁岛上方，可踩踏借力拿到第二枚大星印！）
    { kind: 'crane', x: 46.8, y: 7.4, z: -3.2, patrolX: 2.6, speed: 2.4 },
    // 折纸甲虫（踩一次缩壳，踢出去撞飞墨团小妖！）
    { kind: 'beetle', x: 56.5, y: 2.0, z: 0.4, patrolX: 2.4, speed: 2.6 },
    { kind: 'goomba', x: 60.5, y: 2.0, z: 0.4, patrolZ: 1.8, speed: 2.0 },
  ],
  coins: [
    { x: 1.0, y: 0.9, z: 0, count: 4, dx: 1.3 },
    { x: 10.2, y: 2.2, z: -1.0, count: 3, dx: 1.1, arcH: 1.2 },
    { x: 25.5, y: 2.4, z: -0.5, count: 4, dx: 1.6 },
    { x: 42.2, y: 5.5, z: -2.8, count: 4, dx: 0.9, dy: 0.5, arcH: 1.4 },
    { x: 51.0, y: 3.8, z: -1.2, count: 3, dx: 1.3, arcH: 0.8 },
    { x: 65.2, y: 4.0, z: 0, count: 3, dx: 1.9, dy: 1.1 },
  ],
  starMedals: [
    // 星印 1：立体纵深高台石坛
    { x: 14.0, y: 4.5, z: -6.8 },
    // 星印 2：丹阁岛高空（踩纸鹤或长按纸翼滑翔取得）
    { x: 46.8, y: 10.1, z: -3.2 },
    // 星印 3：终点阶梯高空跃击路线
    { x: 71.2, y: 7.6, z: 0 },
  ],
};

/**
 * 第二卷 · 1-2 丹霞翻折阁（进阶马力欧 3D 大陆红蓝节拍翻折板 + 立体阁楼攀登！）
 * 节奏设计：
 * 1. 丹霞山门起步 -> 3D 红蓝节拍翻折桥（跟着木鱼节拍稳稳跳过去！）
 * 2. 折纸甲虫庭院 + 纵深侧翼折纸桥拿第一枚大星印
 * 3. 中途朱印存档台 + 双层荷叶弹跳阁楼攀爬（第二枚大星印藏在侧翼云舟上）
 * 4. 终极红蓝节拍折纸阶梯冲刺 -> 高空飞跃抓住终点朱砂牌坊旗杆！
 */
const COURSE_2: CourseDef = {
  id: 1,
  code: '第二卷 · 1-2',
  title: '丹霞翻折阁',
  subtitle: '听木鱼节拍踩红蓝翻折板 · 踩甲虫缩壳踢飞 · 长按空格展翼滑翔',
  theme: DANXIA_THEME,
  spawn: { x: 0, y: 0.6, z: 0 },
  checkpoint: { x: 35.5, y: 2.2, z: -2.2 },
  goal: { x: 75.5, y: 5.6, z: 0 },
  camOffset: { x: -4.2, y: 10.2, z: 15.0 },
  fallY: -12,
  islands: [
    // 1. 丹霞山门起点
    { x: 1.8, y: 0, z: 0, w: 9.5, h: 2.2, d: 8.0, style: 'pagoda', decor: ['torii', 'lantern', 'pine'] },
    // 2. 节拍桥中继石台
    { x: 20.5, y: 0.8, z: 0, w: 7.8, h: 2.2, d: 7.5, style: 'meadow', decor: ['pine', 'bamboo'] },
    // 2b. 纵深支路岛（通过折纸桥连接，第一枚大星印！）
    { x: 20.5, y: 1.4, z: -11.2, w: 4.8, h: 1.8, d: 4.6, style: 'stone', decor: ['lantern'] },
    // 3. 中途朱印存档大阁岛
    { x: 36.2, y: 2.2, z: -0.5, w: 9.6, h: 2.4, d: 8.6, style: 'pagoda', decor: ['pine', 'lantern'] },
    // 4. 二层阁台
    { x: 47.0, y: 5.4, z: -0.5, w: 7.2, h: 2.2, d: 7.2, style: 'stone', decor: ['bamboo', 'lantern'] },
    // 5. 空中纵深云台（第二枚大星印！）
    { x: 47.0, y: 6.2, z: -9.2, w: 4.4, h: 1.5, d: 4.2, style: 'pagoda', decor: ['lantern'] },
    // 6. 冲刺前高台
    { x: 64.5, y: 6.4, z: 0, w: 6.4, h: 2.2, d: 6.8, style: 'meadow', decor: ['pine'] },
    // 7. 终点高阶梯 + 丹霞顶峰旗杆岛
    { x: 69.2, y: 7.8, z: 0, w: 2.1, h: 2.2, d: 4.2, style: 'stairs' },
    { x: 76.2, y: 5.6, z: 0, w: 10.5, h: 2.8, d: 9.0, style: 'pagoda', decor: ['pine', 'lantern'] },
  ],
  movingPlatforms: [
    // 通向第二枚大星印的云筏
    { x: 47.0, y: 5.6, z: -5.2, w: 3.0, h: 0.5, d: 2.6, dx: 0, dy: 0.6, dz: -1.3, speed: 1.35, style: 'cloud' },
  ],
  switches: [
    { id: 'bridge_2', x: 20.5, y: 0.8, z: -2.4 },
  ],
  foldBridges: [
    // 沿 -Z 纵深方向展开 3 节折纸桥！展示真正的 3D 空间展开魅力！
    { switchId: 'bridge_2', x: 20.5, y: 1.15, z: -3.75, dir: '-z', segments: 3, segLen: 1.75, width: 3.2 },
  ],
  flipPanels: [
    // 第一段红蓝节拍翻折桥（x=8.5 ~ 15.2）
    { x: 8.8, y: 0.3, z: 0, w: 2.7, d: 3.2, group: 0 },
    { x: 12.0, y: 0.55, z: 0.6, w: 2.7, d: 3.2, group: 1 },
    { x: 15.2, y: 0.8, z: -0.4, w: 2.7, d: 3.2, group: 0 },

    // 第二段中继节拍板（x=26.6 ~ 29.8）
    { x: 26.8, y: 1.4, z: -0.4, w: 2.8, d: 3.4, group: 1 },
    { x: 30.0, y: 1.8, z: -0.4, w: 2.8, d: 3.4, group: 0 },

    // 第三段高空冲刺红蓝节拍桥（x=53.0 ~ 59.5）
    { x: 53.2, y: 5.7, z: -0.4, w: 2.7, d: 3.4, group: 0 },
    { x: 56.4, y: 6.0, z: 0.5, w: 2.7, d: 3.4, group: 1 },
    { x: 59.6, y: 6.3, z: -0.2, w: 2.7, d: 3.4, group: 0 },
  ],
  bouncePads: [
    // 存档阁楼旁的折纸莲花弹簧
    { x: 40.4, y: 2.2, z: -0.5, power: 21.8 },
  ],
  blocks: [
    { x: 3.5, y: 2.9, z: -1.8, reward: 'feather' },
    { x: 22.0, y: 3.7, z: 1.4, reward: 'coins' },
    { x: 35.0, y: 5.1, z: 1.6, reward: 'feather' },
    { x: 47.0, y: 8.3, z: 1.2, reward: 'star_burst' },
  ],
  enemies: [
    { kind: 'beetle', x: 19.6, y: 0.8, z: 1.2, patrolX: 2.4, speed: 2.6 },
    { kind: 'goomba', x: 22.2, y: 0.8, z: 1.2, patrolZ: 1.6, speed: 2.2 },
    { kind: 'goomba', x: 37.5, y: 2.2, z: 1.5, patrolX: 2.5, speed: 2.4 },
    { kind: 'beetle', x: 47.0, y: 5.4, z: -0.4, patrolX: 2.3, speed: 2.8 },
    { kind: 'crane', x: 56.4, y: 8.6, z: 0.0, patrolX: 3.0, speed: 2.5 },
    { kind: 'goomba', x: 64.5, y: 6.4, z: 0.4, patrolZ: 2.0, speed: 2.3 },
  ],
  coins: [
    { x: 8.8, y: 1.5, z: 0, count: 3, dx: 3.2, dy: 0.25 },
    { x: 20.5, y: 2.2, z: -5.0, count: 3, dz: -1.6 },
    { x: 42.0, y: 5.6, z: -0.5, count: 3, dx: 1.2, arcH: 1.6 },
    { x: 53.2, y: 7.0, z: -0.2, count: 3, dx: 3.2, dy: 0.3 },
    { x: 69.2, y: 9.0, z: 0, count: 3, dx: 1.5, arcH: 1.2 },
  ],
  starMedals: [
    // 星印 1：沿 -Z 翻折桥深处的秘境石台
    { x: 20.5, y: 2.8, z: -11.2 },
    // 星印 2：乘云筏抵达的丹霞悬台
    { x: 47.0, y: 7.6, z: -9.2 },
    // 星印 3：踩高空纸鹤或展翼滑翔拿取
    { x: 56.4, y: 10.6, z: 0.0 },
  ],
};

export const COURSES: CourseDef[] = [COURSE_1, COURSE_2];
