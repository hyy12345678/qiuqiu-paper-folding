export interface Box3D {
  id: string;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
  /** Velocity carried by moving platforms (units per frame delta already applied) */
  dx?: number;
  dy?: number;
  dz?: number;
  active: boolean;
  /** Optional tag for blocks/switches */
  tag?: 'island' | 'moving' | 'bridge' | 'flip' | 'block';
  refIndex?: number;
}

export interface MoveResult {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  grounded: boolean;
  groundBox: Box3D | null;
  ceilingBox: Box3D | null;
  wallHit: boolean;
}

/**
 * 3D 轴分离 AABB 物理求解器（专为马力欧 3D 大陆式爽快精确跳台手感打造）
 * 角色包围盒定义：中心 (x, z)，脚底在 y，头顶在 y + height，半宽 halfW。
 */
export function resolveMove3D(
  x: number,
  y: number,
  z: number,
  vx: number,
  vy: number,
  vz: number,
  dt: number,
  halfW: number,
  height: number,
  solids: Box3D[],
): MoveResult {
  const eps = 0.001;
  let nx = x;
  let ny = y;
  let nz = z;
  let nvx = vx;
  let nvy = vy;
  let nvz = vz;
  let grounded = false;
  let groundBox: Box3D | null = null;
  let ceilingBox: Box3D | null = null;
  let wallHit = false;

  // --- 1. X 轴移动与碰撞 ---
  nx += nvx * dt;
  for (let i = 0; i < solids.length; i++) {
    const b = solids[i];
    if (!b.active) continue;
    if (ny + height <= b.minY + eps || ny >= b.maxY - eps) continue;
    if (nz + halfW <= b.minZ + eps || nz - halfW >= b.maxZ - eps) continue;
    if (nx + halfW > b.minX && nx - halfW < b.maxX) {
      // 小台阶自动宽容跨越（如折纸桥接缝 < 0.22）
      const stepUp = b.maxY - ny;
      if (stepUp > 0 && stepUp <= 0.24 && nvy <= 0.5) {
        ny = b.maxY;
        grounded = true;
        groundBox = b;
        continue;
      }
      if (nvx > 0) nx = b.minX - halfW;
      else if (nvx < 0) nx = b.maxX + halfW;
      nvx = 0;
      wallHit = true;
    }
  }

  // --- 2. Z 轴移动与碰撞 ---
  nz += nvz * dt;
  for (let i = 0; i < solids.length; i++) {
    const b = solids[i];
    if (!b.active) continue;
    if (ny + height <= b.minY + eps || ny >= b.maxY - eps) continue;
    if (nx + halfW <= b.minX + eps || nx - halfW >= b.maxX - eps) continue;
    if (nz + halfW > b.minZ && nz - halfW < b.maxZ) {
      const stepUp = b.maxY - ny;
      if (stepUp > 0 && stepUp <= 0.24 && nvy <= 0.5) {
        ny = b.maxY;
        grounded = true;
        groundBox = b;
        continue;
      }
      if (nvz > 0) nz = b.minZ - halfW;
      else if (nvz < 0) nz = b.maxZ + halfW;
      nvz = 0;
      wallHit = true;
    }
  }

  // --- 3. Y 轴移动与落地/顶头碰撞 ---
  const prevY = ny;
  ny += nvy * dt;
  for (let i = 0; i < solids.length; i++) {
    const b = solids[i];
    if (!b.active) continue;
    if (nx + halfW <= b.minX + eps || nx - halfW >= b.maxX - eps) continue;
    if (nz + halfW <= b.minZ + eps || nz - halfW >= b.maxZ - eps) continue;

    if (ny + height > b.minY && ny < b.maxY) {
      if (nvy <= 0 && prevY >= b.maxY - 0.35) {
        ny = b.maxY;
        nvy = 0;
        grounded = true;
        groundBox = b;
      } else if (nvy > 0 && prevY + height <= b.minY + 0.4) {
        ny = b.minY - height;
        nvy = -1.2;
        ceilingBox = b;
      }
    }
  }

  // --- 4. 贴地探针（防止站在移动平台向下移动时产生微抖） ---
  if (!grounded && nvy <= 0) {
    for (let i = 0; i < solids.length; i++) {
      const b = solids[i];
      if (!b.active) continue;
      if (nx + halfW <= b.minX + eps || nx - halfW >= b.maxX - eps) continue;
      if (nz + halfW <= b.minZ + eps || nz - halfW >= b.maxZ - eps) continue;
      const dist = ny - b.maxY;
      if (dist >= -0.05 && dist <= 0.08) {
        ny = b.maxY;
        nvy = 0;
        grounded = true;
        groundBox = b;
        break;
      }
    }
  }

  return { x: nx, y: ny, z: nz, vx: nvx, vy: nvy, vz: nvz, grounded, groundBox, ceilingBox, wallHit };
}

/** 向下投影检测正下方最高可行走表面高度（驱动脚下清晰水墨落点影） */
export function findShadowSurfaceY(x: number, y: number, z: number, solids: Box3D[]): number | null {
  let best: number | null = null;
  for (let i = 0; i < solids.length; i++) {
    const b = solids[i];
    if (!b.active) continue;
    if (x < b.minX - 0.15 || x > b.maxX + 0.15) continue;
    if (z < b.minZ - 0.15 || z > b.maxZ + 0.15) continue;
    if (b.maxY <= y + 0.25) {
      if (best === null || b.maxY > best) {
        best = b.maxY;
      }
    }
  }
  return best;
}
