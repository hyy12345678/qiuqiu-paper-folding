/** 全局手感与规则调参（初稿数值，供手感讨论） */
export const CFG = {
  dt: 1 / 60,
  // 跳跃手感：上抛快、下落慢（0.7）、悬浮更慢
  gravityUp: -26,
  gravityDownFactor: 0.7,
  floatGravityFactor: 0.32,
  floatMaxFall: -2.2,
  // 水平
  moveSpeed: 5.6,
  sprintSpeed: 8.4,
  accel: 70,
  airAccel: 38,
  friction: 60,
  // 跳
  jumpVel: 8.8,
  doubleJumpVel: 7.6,
  jumpCut: 0.45,
  coyote: 0.1,
  jumpBuffer: 0.12,
  // 玩家碰撞体
  playerW: 0.9,
  playerH: 0.9,
  // 纸团
  maxBalls: 4,
  ballSpeed: 11.5,
  ballGravity: -18,
  ballLife: 3.0,
  ballRestitution: 0.42,
  ballSize: 0.34,
  // 交互
  swallowRange: 1.35,
  foldPointRange: 1.7,
  collectRadius: 0.6,
  // 世界
  killY: -6,
  // 对折演出
  flipDur: 1.0,
  foldDur: 0.9,
} as const;

export const COLORS = {
  bg: 0xf5f0e4,
  groundFront: 0xcfc7b8,
  groundBack: 0xbfb8ab,
  platform: 0xd8d0be,
  star: 0xe5434b,
  flowerPetal: 0xf2a7c3,
  flowerCore: 0xffd95e,
  foldLine: 0xe5434b,
  qiuqiu: 0xfdfaf2,
  pile: 0xe9e2cd,
  goal: 0x8fd6a4,
} as const;
