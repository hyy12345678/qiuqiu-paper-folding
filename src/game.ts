import * as THREE from 'three';
import { CFG, COLORS } from './config';
import { LEVELS, type LevelDef } from './levels';
import type { Input } from './input';
import { Sfx } from './audio';
import { Qiuqiu } from './gfx/qiuqiu';
import { FoldCard, createStudioEnvMap, paperMaterial } from './gfx/paper';
import { makePlatform, makeStar, makeFlower, makePile, makeGoal, makeFoldMarker } from './gfx/entities';
import { Backdrop } from './gfx/backdrop';
import { Particles } from './gfx/particles';
import { BallSystem } from './balls';
import type { Layer, Solid } from './physics';
import { sweep, grounded, groundTopAt, pointNear } from './physics';
import { clamp, damp, easeInOut, lerp } from './util';
import type { Hud } from './hud';

type EntKind = 'platform' | 'star' | 'flower' | 'pile' | 'goal' | 'foldpoint';

interface Ent {
  kind: EntKind;
  x: number;
  y: number;
  w: number;
  h: number;
  layer: Layer;
  foldable: boolean;
  type?: 'flip' | 'fold';
  mesh: THREE.Object3D;
  collected?: boolean;
  cooldown?: number;
}

interface FoldAnim {
  kind: 'flip' | 'flipback' | 'fold' | 'unfold';
  t: number;
  dur: number;
  swapped: boolean;
  fx: number;
  fy: number;
}

const HALF_W = CFG.playerW / 2;
const HALF_H = CFG.playerH / 2;

export class Game {
  readonly scene = new THREE.Scene();
  readonly camera: THREE.PerspectiveCamera;
  private renderer: THREE.WebGLRenderer;
  private sfx: Sfx;
  private hud: Hud;

  private keyLight: THREE.DirectionalLight;
  private keyTarget = new THREE.Object3D();

  private root = new THREE.Group();
  private frontGroup = new THREE.Group();
  private backGroup = new THREE.Group();
  private foldGroup = new THREE.Group(); // 可折叠半张（枢轴在折痕上）
  private sweepPlane: THREE.Mesh; // 翻面页扫
  private qiuqiu = new Qiuqiu();
  private balls = new BallSystem();
  private backdrop = new Backdrop();
  private particles = new Particles();
  private card: FoldCard | null = null;
  private cardT = 0;
  private cardHold = false;

  private level!: LevelDef;
  levelIndex = 0;
  private ents: Ent[] = [];
  private solids: Solid[] = [];
  private extraSolids: Solid[] = []; // 边界墙
  private foldX: number | null = null;

  // 对折状态
  private side: Layer = 'front';
  private folded = false;
  private anim: FoldAnim | null = null;

  // 玩家
  private px = 0;
  private py = 0;
  private vx = 0;
  private vy = 0;
  private onGround = false;
  private facing: 1 | -1 = 1;
  private coyoteT = 0;
  private bufferT = 0;
  private doubleAvail = true;
  private jumpCut = false;
  private hurtT = 0;
  private ballCount = CFG.maxBalls;
  private aimingNow = false;
  private floatingNow = false;

  // 相机
  private camX = 0;
  private camY = 3.2;

  // 结算
  private stats = { stars: 0, starsTotal: 0, flowers: 0, flowersTotal: 0, deaths: 0, time: 0 };
  private state: 'play' | 'goal' = 'play';

  constructor(renderer: THREE.WebGLRenderer, sfx: Sfx, hud: Hud) {
    this.renderer = renderer;
    this.sfx = sfx;
    this.hud = hud;
    this.camera = new THREE.PerspectiveCamera(46, 1, 0.1, 120);

    this.scene.background = new THREE.Color(COLORS.bg);
    // 暖光手工房环境反射贴图（让光泽收集品、纽扣、瓶盖真实反光）
    this.scene.environment = createStudioEnvMap(this.renderer);

    // 阳光灿烂的《耀西的手工世界》高调暖阳照明：通透亮天光 + 暖金阳光主光 + 柔和暖补光（阴影轻盈不阴沉）
    const hemi = new THREE.HemisphereLight(0xf2fcff, 0xffe4a8, 1.38);

    this.keyLight = new THREE.DirectionalLight(0xfff7dc, 2.55);
    this.keyLight.position.set(6, 12, 14);
    this.keyLight.castShadow = true;
    this.keyLight.shadow.mapSize.set(2048, 2048);
    this.keyLight.shadow.camera.near = 1;
    this.keyLight.shadow.camera.far = 42;
    this.keyLight.shadow.camera.left = -16;
    this.keyLight.shadow.camera.right = 16;
    this.keyLight.shadow.camera.top = 12;
    this.keyLight.shadow.camera.bottom = -10;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.normalBias = 0.025;
    this.keyLight.shadow.radius = 3.5;
    this.keyLight.target = this.keyTarget;

    const rimFill = new THREE.DirectionalLight(0xfff4d6, 0.85);
    rimFill.position.set(-8, 7, 10);

    this.scene.add(hemi, this.keyLight, this.keyTarget, rimFill);

    this.sweepPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(38, 28),
      paperMaterial(0xfdf5e2, { transparent: true, opacity: 0.98, normalScale: 0.45 }),
    );
    this.sweepPlane.visible = false;
    this.scene.add(this.root);
    this.root.add(this.frontGroup, this.backGroup, this.foldGroup, this.sweepPlane);
    this.scene.add(
      this.backdrop.group,
      this.qiuqiu.group,
      this.qiuqiu.shadow,
      this.balls.group,
      this.particles.group,
    );

    this.loadLevel(0);
  }

  // ---------------- 关卡 ----------------

  loadLevel(index: number) {
    this.levelIndex = index;
    const def = LEVELS[index];
    this.level = def;
    this.disposeLevel();

    this.side = 'front';
    this.folded = false;
    this.anim = null;
    this.state = 'play';
    this.stats = { stars: 0, starsTotal: def.stars.length, flowers: 0, flowersTotal: def.flowers.length, deaths: 0, time: 0 };
    this.ballCount = CFG.maxBalls;

    const foldFp = def.foldPoints.find((f) => f.type === 'fold');
    this.foldX = foldFp ? foldFp.x : null;
    if (this.foldX !== null) {
      this.foldGroup.position.set(this.foldX, 0, 0);
      this.foldGroup.rotation.y = 0;
    }
    this.foldGroup.visible = this.foldX !== null;

    // 边界墙
    this.extraSolids = [
      { x: -1.6, y: -3, w: 1, h: 20, layer: 'front', oneWay: false },
      { x: def.width + 0.6, y: -3, w: 1, h: 20, layer: 'front', oneWay: false },
    ];

    const addEnt = (e: Ent) => {
      this.ents.push(e);
      if (e.foldable && this.foldX !== null) {
        e.mesh.position.x -= this.foldX;
        this.foldGroup.add(e.mesh);
      } else if (e.layer === 'back') {
        this.backGroup.add(e.mesh);
      } else {
        this.frontGroup.add(e.mesh);
      }
    };

    for (const p of def.platforms) {
      const back = p.layer === 'back';
      const tint = back
        ? { grass: def.palette.backGrass, dirt: def.palette.backDirt }
        : { grass: def.palette.grass, dirt: def.palette.dirt };
      const mesh = makePlatform(p.w, p.h, tint, { isBack: back, seed: index * 97 + p.x * 3.1 + p.y * 5.7 });
      mesh.position.set(p.x + p.w / 2, p.y + p.h / 2, 0);
      addEnt({
        kind: 'platform', x: p.x, y: p.y, w: p.w, h: p.h,
        layer: p.layer ?? 'front', foldable: !!p.foldable, mesh,
      });
    }
    for (const s of def.stars) {
      const mesh = makeStar();
      mesh.position.set(s.x, s.y, 0.3);
      mesh.userData.baseY = s.y;
      addEnt({ kind: 'star', x: s.x, y: s.y, w: 0, h: 0, layer: s.layer ?? 'front', foldable: !!s.foldable, mesh });
    }
    for (const f of def.flowers) {
      const mesh = makeFlower();
      mesh.position.set(f.x, f.y, 0.3);
      addEnt({ kind: 'flower', x: f.x, y: f.y, w: 0, h: 0, layer: f.layer ?? 'front', foldable: !!f.foldable, mesh });
    }
    for (const p of def.piles) {
      const mesh = makePile();
      mesh.position.set(p.x, p.y, 0);
      addEnt({ kind: 'pile', x: p.x, y: p.y, w: 0, h: 0, layer: p.layer ?? 'front', foldable: !!p.foldable, mesh });
    }
    {
      const g = def.goal;
      const mesh = makeGoal();
      mesh.position.set(g.x, g.y - 1.2, 0);
      addEnt({ kind: 'goal', x: g.x, y: g.y, w: 1.8, h: 2.4, layer: g.layer ?? 'front', foldable: false, mesh });
    }
    for (const fp of def.foldPoints) {
      const mesh = makeFoldMarker(fp.type);
      mesh.position.set(fp.x, fp.y, 0);
      addEnt({ kind: 'foldpoint', x: fp.x, y: fp.y, w: 0, h: 0, layer: 'front', foldable: false, type: fp.type, mesh });
    }

    if (def.card) {
      this.card = new FoldCard();
      this.card.mesh.position.set(def.card.x, def.card.y, 0);
      this.frontGroup.add(this.card.mesh);
    } else {
      this.card = null;
    }

    // 出生
    this.px = def.spawn.x;
    this.py = def.spawn.y;
    this.vx = 0;
    this.vy = 0;
    this.facing = this.levelIndex === 2 ? -1 : 1;
    this.camX = this.px;
    this.camY = 3.2;

    this.backdrop.build(def.palette, def.width);
    // 雾效推远到 46~110，彻底消除中近景发白雾蒙感，只给极远景留一丝通透空气层
    this.scene.fog = new THREE.Fog(new THREE.Color(def.palette.fog), 46, 110);
    this.particles.clear();

    this.rebuildSolids();
    this.setLayerVisual();
    this.balls.clearAll();
    this.balls.hideAim();
    this.hud.setLevelInfo(def.name, def.note, index);
    this.hud.setGoal(false);
    this.updateHud();
  }

  private disposeLevel() {
    for (const grp of [this.frontGroup, this.backGroup, this.foldGroup]) {
      for (const child of [...grp.children]) {
        grp.remove(child);
        child.traverse((o) => {
          const m = o as THREE.Mesh;
          if (m.geometry) m.geometry.dispose();
          if (m.material) {
            if (Array.isArray(m.material)) m.material.forEach((mt) => mt.dispose());
            else (m.material as THREE.Material).dispose();
          }
        });
      }
    }
    this.ents = [];
  }

  // ---------------- 对折系统 ----------------

  /** 实体在当前对折状态下的有效 X（可折叠实体在对折后镜像） */
  private entX(e: Ent): number {
    if (e.foldable && this.folded && this.foldX !== null) {
      if (e.kind === 'platform') return 2 * this.foldX - e.x - e.w;
      return 2 * this.foldX - e.x;
    }
    return e.x;
  }

  private rebuildSolids() {
    this.solids = [];
    for (const e of this.ents) {
      if (e.kind !== 'platform') continue;
      if (e.layer !== this.side) continue;
      this.solids.push({ x: this.entX(e), y: e.y, w: e.w, h: e.h, layer: e.layer, oneWay: false });
    }
    this.solids.push(...this.extraSolids);
  }

  private setLayerVisual() {
    const hasBack = this.ents.some((e) => e.layer === 'back');
    this.frontGroup.visible = this.side === 'front' || !hasBack;
    this.setOpacity(this.backGroup, this.side === 'back' ? 1 : hasBack ? 0.18 : 1);
    this.setOpacity(this.frontGroup, 1);
  }

  private setOpacity(grp: THREE.Group, opacity: number) {
    grp.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.Material | undefined;
      if (m && 'opacity' in m) {
        const sm = m as THREE.MeshStandardMaterial;
        if (sm.userData.origTransparent === undefined) {
          sm.userData.origTransparent = sm.transparent;
        }
        sm.transparent = opacity < 1 || Boolean(sm.userData.origTransparent);
        sm.opacity = opacity;
      }
    });
  }

  private beginFold(kind: FoldAnim['kind'], fx: number, fy: number) {
    this.anim = { kind, t: 0, dur: kind === 'flip' || kind === 'flipback' ? CFG.flipDur : CFG.foldDur, swapped: false, fx, fy };
    if (kind === 'fold' || kind === 'unfold') {
      // 玩家吸附到折痕点，避免站在被折叠的平台上悬空
      this.px = fx;
      this.py = fy + HALF_H + 0.05;
      this.vx = 0;
      this.vy = 0;
    }
    this.sfx.fold();
    this.hud.setFoldBtn(false);
  }

  private updateAnim(dt: number) {
    const a = this.anim!;
    a.t += dt;
    const raw = clamp(a.t / a.dur, 0, 1);
    const e = easeInOut(raw);

    if (a.kind === 'flip' || a.kind === 'flipback') {
      // 页扫：一张大纸从右翻到左，盖满屏幕的瞬间切换正/背面
      this.sweepPlane.visible = true;
      this.sweepPlane.position.set(a.fx, 3.2, 4.5);
      const from = a.kind === 'flip' ? Math.PI / 2 : -Math.PI / 2;
      const to = a.kind === 'flip' ? -Math.PI / 2 : Math.PI / 2;
      this.sweepPlane.rotation.y = lerp(from, to, e);
      if (!a.swapped && raw >= 0.5) {
        a.swapped = true;
        this.side = a.kind === 'flip' ? 'back' : 'front';
        this.rebuildSolids();
        this.setLayerVisual();
        // 玩家落到折痕点在目标面的地面上
        this.px = a.fx;
        const top = groundTopAt(a.fx - 0.4, a.fx + 0.4, a.fy + 2.5, this.solids);
        this.py = (top === -Infinity ? a.fy : top) + HALF_H + 0.02;
        this.vx = 0;
        this.vy = 0;
      }
    } else {
      // 空间对折：右半张纸沿折痕整体翻过来（视觉=物理：镜像）
      this.foldGroup.rotation.y = a.kind === 'fold' ? e * Math.PI : (1 - e) * Math.PI;
      if (!a.swapped && raw >= 0.5 && a.kind === 'fold') {
        a.swapped = true;
      }
    }

    if (raw >= 1) {
      if (a.kind === 'flip' || a.kind === 'flipback') this.sweepPlane.visible = false;
      if (a.kind === 'fold') this.folded = true;
      if (a.kind === 'unfold') this.folded = false;
      this.rebuildSolids();
      this.anim = null;
      this.particles.burst(a.fx, a.fy + 1.2, [0xe5434b, 0xffffff, 0xffd95e, 0x5ab8e0], 24, 4.8);
    }
  }

  // ---------------- 主更新 ----------------

  update(dt: number, input: Input) {
    this.particles.update(dt);
    if (this.anim) {
      this.updateAnim(dt);
      this.animateProps(dt, true);
      this.syncVisual(dt, true);
      return;
    }
    if (this.state === 'goal') {
      this.animateProps(dt, false);
      this.syncVisual(dt, false);
      return;
    }
    this.stats.time += dt;
    this.tickPlayer(dt, input);
    this.tickInteractions(dt, input);
    this.animateProps(dt, false);
    this.syncVisual(dt, false);
  }

  private tickPlayer(dt: number, input: Input) {
    const moveX = input.moveX;
    if (moveX !== 0) this.facing = moveX > 0 ? 1 : -1;

    // 水平
    const target = moveX * (input.sprint ? CFG.sprintSpeed : CFG.moveSpeed);
    const a = this.onGround ? CFG.accel : CFG.airAccel;
    if (moveX !== 0) {
      this.vx = damp(this.vx, target, a / CFG.moveSpeed, dt);
    } else if (this.onGround) {
      const f = CFG.friction * dt;
      this.vx = Math.abs(this.vx) <= f ? 0 : this.vx - Math.sign(this.vx) * f;
    }

    // 计时器
    this.coyoteT -= dt;
    this.bufferT -= dt;
    if (this.hurtT > 0) this.hurtT -= dt;
    const wasGround = this.onGround;

    // 跳跃（缓冲 + 土狼时间 + 二段跳折翼）
    if (input.jumpPressed) this.bufferT = CFG.jumpBuffer;
    if (this.bufferT > 0 && (this.onGround || this.coyoteT > 0)) {
      this.vy = CFG.jumpVel;
      this.onGround = false;
      this.coyoteT = 0;
      this.bufferT = 0;
      this.doubleAvail = true;
      this.jumpCut = true;
      this.sfx.jump();
      this.qiuqiu.squash(true);
      this.qiuqiu.setFace('happy', 0.25);
    } else if (this.bufferT > 0 && !this.onGround && this.doubleAvail) {
      this.vy = CFG.doubleJumpVel;
      this.doubleAvail = false;
      this.bufferT = 0;
      this.jumpCut = true;
      this.sfx.doubleJump();
      this.qiuqiu.squash(true);
      this.qiuqiu.flapWings();
    }
    // 可变跳高：松开截断
    if (this.jumpCut && !input.jumpHeld && this.vy > 0) {
      this.vy *= CFG.jumpCut;
      this.jumpCut = false;
    }

    // 重力：上抛重、下落轻（0.7），悬浮按住再乘 0.32 并限制落速
    let g = CFG.gravityUp;
    if (this.vy <= 0) g *= CFG.gravityDownFactor;
    this.floatingNow = !this.onGround && this.vy < 0 && input.floatHeld;
    if (this.floatingNow) {
      g *= CFG.floatGravityFactor;
      this.vy = Math.max(this.vy, CFG.floatMaxFall);
    }
    this.vy += g * dt;
    this.vy = Math.max(this.vy, -24);

    // 移动 + 碰撞
    const box = { x: this.px - HALF_W, y: this.py - HALF_H, w: CFG.playerW, h: CFG.playerH };
    const prevVy = this.vy;
    const hit = sweep(box, this.vx * dt, this.vy * dt, this.solids);
    this.px = box.x + HALF_W;
    this.py = box.y + HALF_H;
    if (hit.left || hit.right) this.vx = 0;
    if (hit.up) this.vy = 0;
    this.onGround = grounded(box, this.solids);
    if (this.onGround) {
      this.coyoteT = CFG.coyote;
      this.doubleAvail = true;
    }
    if (this.onGround && !wasGround && prevVy < -5) {
      this.qiuqiu.squash(false);
      this.sfx.land();
      if (prevVy < -7) this.particles.puff(this.px, this.py - HALF_H);
    }
    if (this.onGround && this.vy < 0) this.vy = 0;

    // 掉出世界 → 回出生点（收集品不回收，docs 原则 #2）
    if (this.py < CFG.killY) {
      this.stats.deaths++;
      this.hurtT = 0.8;
      this.px = this.level.spawn.x;
      this.py = this.level.spawn.y;
      this.vx = 0;
      this.vy = 0;
      this.sfx.hurt();
      this.updateHud();
    }
  }

  private tickInteractions(dt: number, input: Input) {
    // 收集：纸花 / 折纸星
    for (const e of this.ents) {
      if ((e.kind === 'star' || e.kind === 'flower') && !e.collected && e.layer === this.side) {
        const ex = this.entX(e);
        if (pointNear(this.px, this.py, ex, e.y, CFG.collectRadius)) {
          this.collect(e);
        }
      }
      if (e.kind === 'pile' && (e.cooldown ?? 0) > 0) {
        e.cooldown = (e.cooldown ?? 0) - dt;
        if ((e.cooldown ?? 0) <= 0) e.mesh.visible = true;
      }
    }

    // 吞卷：附近有彩纸卷筒 → +1 纸团
    if (input.swallowPressed && this.ballCount < CFG.maxBalls) {
      for (const e of this.ents) {
        if (e.kind !== 'pile' || e.layer !== this.side || (e.cooldown ?? 0) > 0) continue;
        if (pointNear(this.px, this.py, this.entX(e), e.y + 0.3, CFG.swallowRange)) {
          this.ballCount++;
          e.cooldown = 6;
          e.mesh.visible = false;
          this.sfx.swallow();
          this.qiuqiu.setFace('happy', 0.5);
          this.updateHud();
          break;
        }
      }
    }

    // 折痕点
    let nearFp: Ent | null = null;
    for (const e of this.ents) {
      if (e.kind !== 'foldpoint') continue;
      if (pointNear(this.px, this.py, e.x, e.y, CFG.foldPointRange)) {
        nearFp = e;
        break;
      }
    }
    let foldLabel = '';
    if (nearFp) {
      if (nearFp.type === 'flip') foldLabel = this.side === 'front' ? '翻到背面' : '翻回正面';
      else foldLabel = this.folded ? '展开' : '对折';
    }
    this.hud.setFoldBtn(!!nearFp, foldLabel);
    if (nearFp && input.foldPressed) {
      if (nearFp.type === 'flip') {
        this.beginFold(this.side === 'front' ? 'flip' : 'flipback', nearFp.x, nearFp.y);
      } else {
        this.beginFold(this.folded ? 'unfold' : 'fold', nearFp.x, nearFp.y);
      }
    }

    // 瞄准 & 投掷
    this.aimingNow = input.aimHeld;
    if (input.aimHeld) {
      let angle: number;
      let power: number;
      if (input.aimPointer) {
        const w = this.screenToWorld(input.aimPointer.x, input.aimPointer.y);
        angle = Math.atan2(w.y - this.py, w.x - this.px);
        power = clamp(Math.hypot(w.x - this.px, w.y - this.py) / 9, 0.45, 1);
      } else {
        angle = this.facing === -1 ? Math.PI - input.aimAngle : input.aimAngle;
        power = input.aimPower;
      }
      this.balls.showAim(this.px, this.py + 0.3, angle, power);
    } else {
      this.balls.hideAim();
    }
    if (input.aimReleased) {
      if (this.ballCount > 0) {
        let angle: number;
        let power: number;
        if (input.aimPointer) {
          const w = this.screenToWorld(input.aimPointer.x, input.aimPointer.y);
          angle = Math.atan2(w.y - this.py, w.x - this.px);
          power = clamp(Math.hypot(w.x - this.px, w.y - this.py) / 9, 0.45, 1);
        } else {
          angle = this.facing === -1 ? Math.PI - input.aimAngle : input.aimAngle;
          power = input.aimPower;
        }
        this.ballCount--;
        this.balls.throwBall(this.px, this.py + 0.3, angle, power);
        this.sfx.throwBall();
        this.updateHud();
      } else {
        this.qiuqiu.setFace('hurt', 0.4);
        this.hud.flashNoBall();
      }
    }

    // 纸团飞行（捡收集品回调）
    const bounced = this.balls.update(dt, this.solids, (bx, by, r) => {
      for (const e of this.ents) {
        if ((e.kind === 'star' || e.kind === 'flower') && !e.collected && e.layer === this.side) {
          if (pointNear(bx, by, this.entX(e), e.y, r)) this.collect(e);
        }
      }
    });
    if (bounced) this.sfx.bounce();

    // 终点
    for (const e of this.ents) {
      if (e.kind === 'goal' && e.layer === this.side && !this.anim) {
        if (
          this.px > e.x - e.w / 2 &&
          this.px < e.x + e.w / 2 &&
          this.py - HALF_H < e.y + e.h / 2 &&
          this.py + HALF_H > e.y - e.h
        ) {
          this.state = 'goal';
          this.qiuqiu.setFace('star');
          this.sfx.goal();
          this.particles.burst(e.x, e.y + 0.6, [0xe5434b, 0xffd95e, 0xf2a7c3, 0x5ab8e0, 0x5cc94c], 32, 5.2);
          this.hud.setGoal(true, {
            levelName: this.level.name,
            stars: this.stats.stars,
            starsTotal: this.stats.starsTotal,
            flowers: this.stats.flowers,
            flowersTotal: this.stats.flowersTotal,
            deaths: this.stats.deaths,
            time: this.stats.time,
          });
        }
      }
    }
  }

  private collect(e: Ent) {
    e.collected = true;
    e.mesh.visible = false;
    const ex = this.entX(e);
    if (e.kind === 'star') {
      this.stats.stars++;
      this.sfx.star();
      this.particles.burst(ex, e.y, [0xe5434b, 0xfffdf5, 0xffcf48], 16);
    } else {
      this.stats.flowers++;
      this.sfx.flower();
      this.particles.burst(ex, e.y, [0xf2a7c3, 0xfffdf5, 0xffcf48, 0x5cc94c], 18);
    }
    this.qiuqiu.setFace('happy', 0.35);
    this.updateHud();
  }

  // ---------------- 视觉同步 ----------------

  private animateProps(dt: number, frozen: boolean) {
    const t = performance.now() / 1000;
    for (const e of this.ents) {
      if (e.kind === 'star' && !e.collected) {
        e.mesh.rotation.y = Math.sin(t * 1.8 + e.x) * 0.45;
        e.mesh.rotation.z = Math.sin(t * 1.2 + e.x) * 0.14;
        e.mesh.position.y = e.y + Math.sin(t * 2.4 + e.x) * 0.1;
      } else if (e.kind === 'flower' && !e.collected) {
        e.mesh.rotation.z = Math.sin(t * 1.6 + e.x) * 0.14;
        e.mesh.scale.setScalar(1 + Math.sin(t * 3 + e.x) * 0.06);
      } else if (e.kind === 'foldpoint') {
        const d = e.mesh.userData.diamond as THREE.Object3D | undefined;
        if (d) {
          d.rotation.y = t * 2.1;
          d.position.y = (e.type === 'fold' ? 4.65 : 3.65) + Math.sin(t * 2.5) * 0.18;
          const near = pointNear(this.px, this.py, e.x, e.y, CFG.foldPointRange) && !frozen;
          d.scale.setScalar(near ? 1.35 : 1);
        }
      } else if (e.kind === 'goal') {
        e.mesh.scale.setScalar(1 + Math.sin(t * 2) * 0.025);
      }
    }
    // 折纸卡演示（art spike #2）
    if (this.card) {
      this.cardT += dt;
      const auto = Math.abs(Math.sin(this.cardT * 0.9));
      this.card.fold = this.cardHold ? 1 : auto;
    }
  }

  toggleCardHold() {
    this.cardHold = !this.cardHold;
  }

  private syncVisual(dt: number, frozen: boolean) {
    this.qiuqiu.group.position.set(this.px, this.py, 0);
    this.qiuqiu.update(dt, {
      vx: this.vx,
      vy: this.vy,
      onGround: this.onGround,
      facing: this.facing,
      hurtT: this.hurtT,
      aiming: this.aimingNow,
      frozen,
      floating: this.floatingNow,
      balls: this.ballCount,
    });
    // 贴纸阴影
    const top = groundTopAt(this.px - 0.35, this.px + 0.35, this.py - HALF_H + 0.05, this.solids);
    if (top === -Infinity) {
      this.qiuqiu.setShadow(this.px, this.py - HALF_H, 0);
    } else {
      const gap = clamp(1 - (this.py - HALF_H - top) / 4, 0.25, 1);
      this.qiuqiu.setShadow(this.px, top, gap);
    }

    // 相机
    const tx = clamp(this.px + clamp(this.vx * 0.32, -2.5, 2.5), 7, this.level.width - 7);
    this.camX = damp(this.camX, tx, 5, dt);
    const ty = clamp(this.py + 1.25, 2.8, 7);
    this.camY = damp(this.camY, ty, 3, dt);
    this.camera.position.set(this.camX, this.camY, 13.4);
    this.camera.lookAt(this.camX, this.camY - 0.55, 0);

    // 暖阳主光阴影范围随镜头平滑跟随，正面充分受光
    this.keyLight.position.set(this.camX + 6, 12, 14);
    this.keyTarget.position.set(this.camX, 1, 0);
    this.keyTarget.updateMatrixWorld();

    this.backdrop.update(this.camX, dt);
  }

  // ---------------- 杂项 ----------------

  private screenToWorld(cx: number, cy: number): { x: number; y: number } {
    const rect = this.renderer.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(
      ((cx - rect.left) / rect.width) * 2 - 1,
      -((cy - rect.top) / rect.height) * 2 + 1,
    );
    const ray = new THREE.Raycaster();
    ray.setFromCamera(ndc, this.camera);
    const o = ray.ray.origin;
    const d = ray.ray.direction;
    const t = -o.z / d.z;
    return { x: o.x + d.x * t, y: o.y + d.y * t };
  }

  playerFacing(): 1 | -1 {
    return this.facing;
  }

  private updateHud() {
    this.hud.setStats(
      this.stats.stars,
      this.stats.starsTotal,
      this.stats.flowers,
      this.stats.flowersTotal,
      this.ballCount,
      this.stats.deaths,
    );
  }

  onResize(w: number, h: number) {
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }
}
