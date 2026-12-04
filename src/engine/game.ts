import * as THREE from 'three';
import { COURSES } from '../levels/courses';
import type { CourseDef, EnemyKind, HudSnapshot } from '../types';
import { OrigamiHero } from '../gfx/hero';
import { InkParticles, InkScenery } from '../gfx/scenery';
import {
  makeCheckpointFlag,
  makeCraneFeatherItem,
  makeFlipPanelMesh,
  makeFoldBridgeTile,
  makeGoalFlagpole,
  makeLotusBouncePad,
  makeMovingPlatformMesh,
  makeOrigamiCoin,
  makeOrigamiEnemy,
  makeOrigamiIsland,
  makeQuestionBlockMesh,
  makeSealSwitch,
  makeStarMedal,
  setBlockUsedVisual,
  type EnemyVisual,
} from '../gfx/props';
import { getSealStampTexture } from '../gfx/inkMaterials';
import { findShadowSurfaceY, resolveMove3D, type Box3D } from './physics3d';
import type { InputManager } from './input';
import { InkAudio } from './audio';

interface MovingRuntime {
  box: Box3D;
  mesh: THREE.Group;
  baseX: number;
  baseY: number;
  baseZ: number;
  dx: number;
  dy: number;
  dz: number;
  speed: number;
  phase: number;
  w: number;
  h: number;
  d: number;
}

interface SwitchRuntime {
  id: string;
  x: number;
  y: number;
  z: number;
  triggered: boolean;
  cap: THREE.Mesh;
}

interface BridgeSegRuntime {
  switchId: string;
  index: number;
  pivot: THREE.Group;
  box: Box3D;
  dir: '+x' | '-x' | '+z' | '-z';
  progress: number;
  delay: number;
  clacked: boolean;
}

interface FlipPanelRuntime {
  mesh: THREE.Group;
  box: Box3D;
  group: 0 | 1;
  baseY: number;
  angle: number;
}

interface BouncePadRuntime {
  x: number;
  y: number;
  z: number;
  power: number;
  petals: THREE.Group;
  springAnim: number;
}

interface BlockRuntime {
  x: number;
  y: number;
  z: number;
  reward: 'coins' | 'feather' | 'star_burst';
  brick: boolean;
  used: boolean;
  mesh: THREE.Mesh;
  box: Box3D;
  bumpAnim: number;
}

interface FeatherPickupRuntime {
  mesh: THREE.Group;
  x: number;
  y: number;
  z: number;
  vy: number;
  collected: boolean;
}

interface EnemyRuntime {
  kind: EnemyKind;
  vis: EnemyVisual;
  x: number;
  y: number;
  z: number;
  baseX: number;
  baseY: number;
  baseZ: number;
  patrolX: number;
  patrolZ: number;
  speed: number;
  dir: number;
  vx: number;
  vz: number;
  state: 'patrol' | 'shell_idle' | 'shell_slide' | 'squashed' | 'dead';
  timer: number;
  respawnTimer: number;
}

interface CoinRuntime {
  mesh: THREE.Group;
  x: number;
  y: number;
  z: number;
  collected: boolean;
  phase: number;
}

interface StarRuntime {
  index: number;
  mesh: THREE.Group;
  x: number;
  y: number;
  z: number;
  collected: boolean;
}

const PLAYER_HALF_W = 0.42;
const PLAYER_HEIGHT = 1.48;
const GRAVITY = 38.0;
const WALK_SPEED = 8.4;
const SPRINT_SPEED = 11.4;
const JUMP_VEL = 14.8;

export class InkOrigamiGame {
  readonly scene = new THREE.Scene();
  readonly camera: THREE.PerspectiveCamera;
  readonly renderer: THREE.WebGLRenderer;
  readonly audio = new InkAudio();

  private input: InputManager;
  private onHud: (snap: HudSnapshot) => void;

  private hemiLight: THREE.HemisphereLight;
  private dirLight: THREE.DirectionalLight;
  private fillLight: THREE.DirectionalLight;

  private worldGroup = new THREE.Group();
  private scenery = new InkScenery();
  private particles = new InkParticles();
  private hero = new OrigamiHero();

  private courseIndex = 0;
  private course!: CourseDef;
  private phase: 'title' | 'play' | 'clear' = 'title';

  // World runtime entities
  private solids: Box3D[] = [];
  private movingPlatforms: MovingRuntime[] = [];
  private switches: SwitchRuntime[] = [];
  private bridgeSegs: BridgeSegRuntime[] = [];
  private flipPanels: FlipPanelRuntime[] = [];
  private bouncePads: BouncePadRuntime[] = [];
  private blocks: BlockRuntime[] = [];
  private pickups: FeatherPickupRuntime[] = [];
  private enemies: EnemyRuntime[] = [];
  private coins: CoinRuntime[] = [];
  private stars: StarRuntime[] = [];

  private checkpointBanner: THREE.Mesh | null = null;
  private checkpointReached = false;
  private goalFlag: THREE.Group | null = null;
  private goalPoleHeight = 7.6;

  // Rhythm Flip Panel clock
  private beatTimer = 0;
  private beatCount = 0;
  private activeFlipGroup: 0 | 1 = 0;

  // Player state
  private px = 0;
  private py = 0;
  private pz = 0;
  private vx = 0;
  private vy = 0;
  private vz = 0;
  private facingYaw = Math.PI / 2;
  private grounded = false;
  private groundBox: Box3D | null = null;
  private coyoteTimer = 0;
  private jumpBufferTimer = 0;
  private gliding = false;
  private glideAudioFired = false;
  private rollTimer = 0;
  private rollCooldown = 0;
  private poundState: 'none' | 'windup' | 'drop' | 'land' = 'none';
  private poundTimer = 0;
  private hp = 3;
  private maxHp = 3;
  private hasFeather = false;
  private hurtTimer = 0;
  private invulnTimer = 0;
  private footstepTimer = 0;
  private hitstopTimer = 0;

  // Stats & Clear
  private coinCount = 0;
  private starFlags: [boolean, boolean, boolean] = [false, false, false];
  private score = 0;
  private timeSec = 0;
  private clearTimer = 0;
  private clearRank: HudSnapshot['clearRank'] = '朱印 · 圆满';
  private clearFlagBonus = 0;
  private promptText = '';
  private promptTimer = 0;

  // Camera
  private camPos = new THREE.Vector3();
  private camLook = new THREE.Vector3();
  private camYawNudge = 0;
  private camShake = 0;
  private titleOrbit = 0;
  private hudEmitAccum = 0;

  constructor(canvas: HTMLCanvasElement, input: InputManager, onHud: (snap: HudSnapshot) => void) {
    this.input = input;
    this.onHud = onHud;

    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.2, 280);

    // 明亮通透的宣纸日光三点照明
    this.hemiLight = new THREE.HemisphereLight(0xedf6f4, 0xdccbb0, 1.08);
    this.scene.add(this.hemiLight);

    this.dirLight = new THREE.DirectionalLight(0xfff8ea, 1.35);
    this.dirLight.castShadow = true;
    this.dirLight.shadow.mapSize.set(2048, 2048);
    this.dirLight.shadow.camera.near = 2;
    this.dirLight.shadow.camera.far = 70;
    const d = 22;
    this.dirLight.shadow.camera.left = -d;
    this.dirLight.shadow.camera.right = d;
    this.dirLight.shadow.camera.top = d;
    this.dirLight.shadow.camera.bottom = -d;
    this.dirLight.shadow.bias = -0.0005;
    this.scene.add(this.dirLight, this.dirLight.target);

    this.fillLight = new THREE.DirectionalLight(0xd9f0f4, 0.45);
    this.fillLight.position.set(-12, 8, -14);
    this.scene.add(this.fillLight);

    this.scene.add(this.scenery.group, this.worldGroup, this.particles.group, this.hero.root, this.hero.shadow);

    this.loadCourse(0, 'title');
  }

  resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  startGame() {
    this.audio.unlock();
    if (this.phase === 'title') {
      this.phase = 'play';
      this.showPrompt('踏上折纸浮岛 · 收集三枚金色大星印！', 3.4);
      this.emitHud();
    }
  }

  selectCourse(idx: number) {
    this.audio.unlock();
    const clamped = ((idx % COURSES.length) + COURSES.length) % COURSES.length;
    this.loadCourse(clamped, 'play');
  }

  restartCourse() {
    this.audio.unlock();
    this.loadCourse(this.courseIndex, 'play');
  }

  nextCourse() {
    this.selectCourse(this.courseIndex + 1);
  }

  toggleMute(): boolean {
    const m = this.audio.toggleMute();
    this.emitHud();
    return m;
  }

  private showPrompt(text: string, dur = 2.6) {
    this.promptText = text;
    this.promptTimer = dur;
  }

  private loadCourse(idx: number, nextPhase: 'title' | 'play') {
    this.courseIndex = idx;
    this.course = COURSES[idx];
    this.phase = nextPhase;

    // Clear previous meshes
    while (this.worldGroup.children.length > 0) {
      this.worldGroup.remove(this.worldGroup.children[0]);
    }
    this.particles.clear();
    this.solids = [];
    this.movingPlatforms = [];
    this.switches = [];
    this.bridgeSegs = [];
    this.flipPanels = [];
    this.bouncePads = [];
    this.blocks = [];
    this.pickups = [];
    this.enemies = [];
    this.coins = [];
    this.stars = [];

    const theme = this.course.theme;
    this.scene.background = new THREE.Color(theme.fogColor);
    this.scene.fog = new THREE.Fog(theme.fogColor, theme.fogNear, theme.fogFar);
    this.hemiLight.color.setHex(theme.ambientSky);
    this.hemiLight.groundColor.setHex(theme.ambientGround);
    this.dirLight.color.setHex(theme.lightTint);

    // Scenery centered around the course midpoint
    const midX = (this.course.spawn.x + this.course.goal.x) * 0.5;
    this.scenery.build(theme, midX, -2);

    // 1. Islands
    this.course.islands.forEach((isl, i) => {
      const mesh = makeOrigamiIsland(isl, theme);
      this.worldGroup.add(mesh);
      this.solids.push({
        id: `isl_${i}`,
        minX: isl.x - isl.w / 2,
        maxX: isl.x + isl.w / 2,
        minY: isl.y - isl.h,
        maxY: isl.y,
        minZ: isl.z - isl.d / 2,
        maxZ: isl.z + isl.d / 2,
        active: true,
        tag: 'island',
      });
    });

    // 2. Moving Platforms
    this.course.movingPlatforms.forEach((mp, i) => {
      const mesh = makeMovingPlatformMesh(mp.w, mp.h, mp.d, mp.style ?? 'ferry', theme);
      mesh.position.set(mp.x, mp.y, mp.z);
      this.worldGroup.add(mesh);
      const box: Box3D = {
        id: `mov_${i}`,
        minX: mp.x - mp.w / 2,
        maxX: mp.x + mp.w / 2,
        minY: mp.y - mp.h,
        maxY: mp.y,
        minZ: mp.z - mp.d / 2,
        maxZ: mp.z + mp.d / 2,
        dx: 0,
        dy: 0,
        dz: 0,
        active: true,
        tag: 'moving',
      };
      this.solids.push(box);
      this.movingPlatforms.push({
        box,
        mesh,
        baseX: mp.x,
        baseY: mp.y,
        baseZ: mp.z,
        dx: mp.dx,
        dy: mp.dy,
        dz: mp.dz,
        speed: mp.speed,
        phase: mp.phase ?? 0,
        w: mp.w,
        h: mp.h,
        d: mp.d,
      });
    });

    // 3. Seal Switches
    this.course.switches.forEach((sw) => {
      const { group, cap } = makeSealSwitch();
      group.position.set(sw.x, sw.y, sw.z);
      this.worldGroup.add(group);
      this.switches.push({ id: sw.id, x: sw.x, y: sw.y, z: sw.z, triggered: false, cap });
    });

    // 4. Folding 3D Origami Bridges
    this.course.foldBridges.forEach((fb, bi) => {
      const isX = fb.dir === '+x' || fb.dir === '-x';
      const sign = fb.dir === '+x' || fb.dir === '+z' ? 1 : -1;
      for (let s = 0; s < fb.segments; s++) {
        const pivot = makeFoldBridgeTile(fb.segLen, fb.width, fb.dir, s, theme);
        const hx = fb.x + (isX ? sign * s * fb.segLen : 0);
        const hz = fb.z + (isX ? 0 : sign * s * fb.segLen);
        pivot.position.set(hx, fb.y, hz);
        // Initially folded back/hidden
        pivot.visible = false;
        this.worldGroup.add(pivot);

        const cx = hx + (isX ? sign * fb.segLen * 0.5 : 0);
        const cz = hz + (isX ? 0 : sign * fb.segLen * 0.5);
        const hw = (isX ? fb.segLen : fb.width) * 0.5;
        const hd = (isX ? fb.width : fb.segLen) * 0.5;

        const box: Box3D = {
          id: `bridge_${bi}_${s}`,
          minX: cx - hw,
          maxX: cx + hw,
          minY: fb.y - 0.35,
          maxY: fb.y,
          minZ: cz - hd,
          maxZ: cz + hd,
          active: false,
          tag: 'bridge',
        };
        this.solids.push(box);
        this.bridgeSegs.push({
          switchId: fb.switchId,
          index: s,
          pivot,
          box,
          dir: fb.dir,
          progress: 0,
          delay: s * 0.16,
          clacked: false,
        });
      }
    });

    // 5. Rhythm Flip Panels
    this.beatTimer = 0;
    this.beatCount = 0;
    this.activeFlipGroup = 0;
    this.course.flipPanels.forEach((fp, i) => {
      const mesh = makeFlipPanelMesh(fp.w, fp.d, fp.group);
      mesh.position.set(fp.x, fp.y - 0.16, fp.z);
      this.worldGroup.add(mesh);
      const isActive = fp.group === this.activeFlipGroup;
      const box: Box3D = {
        id: `flip_${i}`,
        minX: fp.x - fp.w / 2,
        maxX: fp.x + fp.w / 2,
        minY: fp.y - 0.34,
        maxY: fp.y,
        minZ: fp.z - fp.d / 2,
        maxZ: fp.z + fp.d / 2,
        active: isActive,
        tag: 'flip',
      };
      this.solids.push(box);
      this.flipPanels.push({
        mesh,
        box,
        group: fp.group,
        baseY: fp.y - 0.16,
        angle: isActive ? 0 : Math.PI / 2,
      });
    });

    // 6. Lotus Bounce Pads
    this.course.bouncePads.forEach((bp) => {
      const { group, petals } = makeLotusBouncePad(theme);
      group.position.set(bp.x, bp.y, bp.z);
      this.worldGroup.add(group);
      this.bouncePads.push({
        x: bp.x,
        y: bp.y,
        z: bp.z,
        power: bp.power ?? 21.5,
        petals,
        springAnim: 0,
      });
    });

    // 7. Question Seal Blocks
    this.course.blocks.forEach((bl, i) => {
      const mesh = makeQuestionBlockMesh(Boolean(bl.brick));
      mesh.position.set(bl.x, bl.y, bl.z);
      this.worldGroup.add(mesh);
      const half = 0.59;
      const box: Box3D = {
        id: `blk_${i}`,
        minX: bl.x - half,
        maxX: bl.x + half,
        minY: bl.y - half,
        maxY: bl.y + half,
        minZ: bl.z - half,
        maxZ: bl.z + half,
        active: true,
        tag: 'block',
        refIndex: i,
      };
      this.solids.push(box);
      this.blocks.push({
        x: bl.x,
        y: bl.y,
        z: bl.z,
        reward: bl.reward,
        brick: Boolean(bl.brick),
        used: false,
        mesh,
        box,
        bumpAnim: 0,
      });
    });

    // 8. Enemies
    this.course.enemies.forEach((en) => {
      const vis = makeOrigamiEnemy(en.kind);
      vis.root.position.set(en.x, en.y, en.z);
      this.worldGroup.add(vis.root);
      this.enemies.push({
        kind: en.kind,
        vis,
        x: en.x,
        y: en.y,
        z: en.z,
        baseX: en.x,
        baseY: en.y,
        baseZ: en.z,
        patrolX: en.patrolX ?? 0,
        patrolZ: en.patrolZ ?? 0,
        speed: en.speed ?? 2.2,
        dir: 1,
        vx: 0,
        vz: 0,
        state: 'patrol',
        timer: 0,
        respawnTimer: 0,
      });
    });

    // 9. Coins
    let coinIdx = 0;
    this.course.coins.forEach((arc) => {
      const count = arc.count ?? 1;
      for (let i = 0; i < count; i++) {
        const t = count > 1 ? i / (count - 1) : 0;
        const cx = arc.x + (arc.dx ?? 0) * i;
        const cy = arc.y + (arc.dy ?? 0) * i + Math.sin(t * Math.PI) * (arc.arcH ?? 0);
        const cz = arc.z + (arc.dz ?? 0) * i;
        const mesh = makeOrigamiCoin();
        mesh.position.set(cx, cy, cz);
        this.worldGroup.add(mesh);
        this.coins.push({ mesh, x: cx, y: cy, z: cz, collected: false, phase: coinIdx * 0.45 });
        coinIdx++;
      }
    });

    // 10. 3 Giant Star Medals
    this.course.starMedals.forEach((sm, i) => {
      const mesh = makeStarMedal();
      mesh.position.set(sm.x, sm.y, sm.z);
      this.worldGroup.add(mesh);
      this.stars.push({ index: i, mesh, x: sm.x, y: sm.y, z: sm.z, collected: false });
    });

    // 11. Checkpoint Flag
    const cp = makeCheckpointFlag();
    cp.group.position.set(this.course.checkpoint.x, this.course.checkpoint.y, this.course.checkpoint.z);
    this.worldGroup.add(cp.group);
    this.checkpointBanner = cp.banner;
    this.checkpointReached = false;

    // 12. Goal Torii Flagpole
    const goal = makeGoalFlagpole(theme);
    goal.group.position.set(this.course.goal.x, this.course.goal.y, this.course.goal.z);
    this.worldGroup.add(goal.group);
    this.goalFlag = goal.flag;
    this.goalPoleHeight = goal.poleHeight;

    // Reset stats & spawn player
    this.coinCount = 0;
    this.starFlags = [false, false, false];
    this.score = 0;
    this.timeSec = 0;
    this.hp = 3;
    this.hasFeather = false;
    this.clearTimer = 0;
    this.camYawNudge = 0;
    this.respawnPlayer(false);

    // Snap camera immediately
    const off = this.course.camOffset;
    this.camPos.set(this.px + off.x, this.py + off.y, this.pz + off.z);
    this.camLook.set(this.px + 2.2, this.py + 1.2, this.pz);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);

    this.emitHud();
  }

  private respawnPlayer(toCheckpoint: boolean) {
    const pt = toCheckpoint && this.checkpointReached ? this.course.checkpoint : this.course.spawn;
    this.px = pt.x;
    this.py = pt.y + 0.5;
    this.pz = pt.z;
    this.vx = 0;
    this.vy = 0;
    this.vz = 0;
    this.facingYaw = Math.PI / 2;
    this.grounded = false;
    this.gliding = false;
    this.rollTimer = 0;
    this.poundState = 'none';
    this.hurtTimer = 0;
    this.invulnTimer = 1.2;
    this.hp = Math.max(this.hp, 2);
    this.hero.root.position.set(this.px, this.py, this.pz);
  }

  update(rawDt: number) {
    const dt = Math.min(rawDt, 0.045);

    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      this.render();
      return;
    }

    if (this.promptTimer > 0) {
      this.promptTimer -= dt;
      if (this.promptTimer <= 0) this.promptText = '';
    }

    // Update animated world scenery & entities even on title screen
    this.updateMovingPlatforms(dt);
    this.updateBridges(dt);
    this.updateFlipPanels(dt);
    this.updateBouncePads(dt);
    this.updateBlocks(dt);
    this.updateCollectiblesVisuals(dt);
    this.particles.update(dt);

    if (this.phase === 'title') {
      this.titleOrbit += dt * 0.32;
      const ox = this.px + 1.8 + Math.sin(this.titleOrbit) * 2.2;
      const oz = this.pz + 6.4 + Math.cos(this.titleOrbit) * 0.9;
      this.camera.position.set(ox, this.py + 3.1, oz);
      this.camera.lookAt(this.px + 0.5, this.py + 1.05, this.pz);
      this.hero.root.position.set(this.px, this.py, this.pz);
      this.hero.update({
        dt,
        speed: 0,
        maxSpeed: WALK_SPEED,
        vy: 0,
        grounded: true,
        gliding: false,
        rolling: false,
        groundPounding: false,
        hurtTimer: 0,
        invulnTimer: 0,
        hasFeather: false,
        victory: false,
        facingYaw: 0.28,
        turnDelta: 0,
      });
      this.updateShadowAndLight();
      this.scenery.update(dt, this.camera.position);
      this.render();
      this.input.endFrame();
      return;
    }

    if (this.phase === 'clear') {
      this.updateClearSequence(dt);
      this.updateShadowAndLight();
      this.scenery.update(dt, this.camera.position);
      this.render();
      this.input.endFrame();
      return;
    }

    // ===== PLAYING PHASE =====
    this.timeSec += dt;
    if (this.input.restartPressed) {
      this.restartCourse();
      this.input.endFrame();
      return;
    }

    this.updatePlayer(dt);
    this.updateEnemies(dt);
    this.updatePickups(dt);
    this.updateCollectibleHits();
    this.updateGoalAndCheckpoint();
    this.updateCamera(dt);
    this.updateShadowAndLight();
    this.scenery.update(dt, this.camera.position);

    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.08) {
      this.hudEmitAccum = 0;
      this.emitHud();
    }

    this.render();
    this.input.endFrame();
  }

  private updatePlayer(dt: number) {
    if (this.hurtTimer > 0) this.hurtTimer -= dt;
    if (this.invulnTimer > 0) this.invulnTimer -= dt;
    if (this.rollCooldown > 0) this.rollCooldown -= dt;

    // Carry player on moving platform
    if (this.grounded && this.groundBox && this.groundBox.tag === 'moving') {
      this.px += this.groundBox.dx ?? 0;
      this.py += this.groundBox.dy ?? 0;
      this.pz += this.groundBox.dz ?? 0;
    }

    // Camera-aligned movement vector
    const axis = this.input.getMoveAxis();
    const cosY = Math.cos(this.camYawNudge);
    const sinY = Math.sin(this.camYawNudge);
    const moveX = axis.x * cosY + axis.z * sinY;
    const moveZ = -axis.x * sinY + axis.z * cosY;
    const inputMag = Math.hypot(moveX, moveZ);

    // Jump buffering & coyote time
    if (this.input.jumpPressed) this.jumpBufferTimer = 0.14;
    else if (this.jumpBufferTimer > 0) this.jumpBufferTimer -= dt;

    if (this.grounded) this.coyoteTimer = 0.13;
    else if (this.coyoteTimer > 0) this.coyoteTimer -= dt;

    // Ground Pound (C / Ctrl in air)
    if (!this.grounded && this.poundState === 'none' && this.input.poundPressed) {
      this.poundState = 'windup';
      this.poundTimer = 0.15;
      this.gliding = false;
      this.vx *= 0.2;
      this.vz *= 0.2;
      this.vy = 2.5;
      this.audio.roll();
    }

    let turnDelta = 0;

    if (this.poundState === 'windup') {
      this.poundTimer -= dt;
      this.vy = 0;
      if (this.poundTimer <= 0) {
        this.poundState = 'drop';
        this.vy = -29;
      }
    } else if (this.poundState === 'drop') {
      this.vx = 0;
      this.vz = 0;
      this.vy = -30;
    } else if (this.poundState === 'land') {
      this.poundTimer -= dt;
      this.vx *= 0.7;
      this.vz *= 0.7;
      if (this.poundTimer <= 0) this.poundState = 'none';
    } else {
      // Roll / Long Jump trigger
      if (this.grounded && this.rollTimer <= 0 && this.rollCooldown <= 0 && this.input.rollPressed) {
        this.rollTimer = 0.34;
        this.rollCooldown = 0.52;
        const dirX = inputMag > 0.1 ? moveX / inputMag : Math.sin(this.facingYaw);
        const dirZ = inputMag > 0.1 ? moveZ / inputMag : Math.cos(this.facingYaw);
        this.vx = dirX * 14.5;
        this.vz = dirZ * 14.5;
        this.facingYaw = Math.atan2(dirX, dirZ);
        this.hero.triggerSquash(0.76, 1.5);
        this.particles.puff(this.px, this.py, this.pz, 6);
        this.audio.roll();
      }

      if (this.rollTimer > 0) {
        this.rollTimer -= dt;
        // Pressing jump during a roll launches a Mario 3D Land Long Jump!
        if (this.jumpBufferTimer > 0 && this.coyoteTimer > 0) {
          this.jumpBufferTimer = 0;
          this.coyoteTimer = 0;
          this.rollTimer = 0;
          this.vy = 13.4;
          const spd = Math.hypot(this.vx, this.vz);
          if (spd > 1) {
            this.vx = (this.vx / spd) * 14.8;
            this.vz = (this.vz / spd) * 14.8;
          }
          this.grounded = false;
          this.hero.triggerSquash(1.28, -2);
          this.particles.puff(this.px, this.py, this.pz, 8);
          this.audio.jump(true);
        }
      } else {
        // Normal 3D run / air steering
        const targetMax = this.input.sprintHeld ? SPRINT_SPEED : WALK_SPEED;
        const accel = this.grounded ? 52 : 28;
        const drag = this.grounded ? 44 : 10;

        if (inputMag > 0.05) {
          const tx = moveX * targetMax;
          const tz = moveZ * targetMax;
          this.vx += (tx - this.vx) * Math.min(1, dt * (accel / targetMax));
          this.vz += (tz - this.vz) * Math.min(1, dt * (accel / targetMax));

          const targetYaw = Math.atan2(moveX, moveZ);
          let diff = targetYaw - this.facingYaw;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          turnDelta = diff;
          this.facingYaw = targetYaw;
        } else {
          const spd = Math.hypot(this.vx, this.vz);
          const drop = Math.min(spd, drag * dt);
          if (spd > 0.001) {
            this.vx -= (this.vx / spd) * drop;
            this.vz -= (this.vz / spd) * drop;
          }
        }

        // Standard Jump
        if (this.jumpBufferTimer > 0 && this.coyoteTimer > 0) {
          this.jumpBufferTimer = 0;
          this.coyoteTimer = 0;
          this.grounded = false;
          this.vy = JUMP_VEL;
          this.glideAudioFired = false;
          this.hero.triggerSquash(1.28, -2);
          this.particles.puff(this.px, this.py, this.pz, 6);
          this.audio.jump(false);
        }
      }

      // Variable jump height cut
      if (!this.grounded && this.vy > 4.0 && !this.input.jumpHeld) {
        this.vy -= GRAVITY * 0.85 * dt;
      }

      // Origami Crane Glide (hold Jump while descending!)
      const canGlide = !this.grounded && this.vy < 0.8 && this.input.jumpHeld && this.rollTimer <= 0;
      this.gliding = canGlide;
      if (canGlide) {
        if (!this.glideAudioFired) {
          this.glideAudioFired = true;
          this.audio.glideOpen();
          this.particles.puff(this.px, this.py + 0.6, this.pz, 4, 0xffdf7a);
        }
        const maxFall = this.hasFeather ? -2.3 : -3.6;
        this.vy = Math.max(maxFall, this.vy - GRAVITY * 0.32 * dt);
      } else {
        this.vy = Math.max(-28, this.vy - GRAVITY * dt);
      }
    }

    // Resolve 3D AABB collisions
    const wasGrounded = this.grounded;
    const res = resolveMove3D(
      this.px,
      this.py,
      this.pz,
      this.vx,
      this.vy,
      this.vz,
      dt,
      PLAYER_HALF_W,
      PLAYER_HEIGHT,
      this.solids,
    );

    this.px = res.x;
    this.py = res.y;
    this.pz = res.z;
    this.vx = res.vx;
    this.vy = res.vy;
    this.vz = res.vz;
    this.grounded = res.grounded;
    this.groundBox = res.groundBox;

    // Head-bump Question Block from below!
    if (res.ceilingBox && res.ceilingBox.tag === 'block' && res.ceilingBox.refIndex !== undefined) {
      this.triggerBlock(res.ceilingBox.refIndex);
    }

    // Landing juice & Ground Pound shockwave impact!
    if (!wasGrounded && this.grounded) {
      this.gliding = false;
      if (this.poundState === 'drop') {
        this.poundState = 'land';
        this.poundTimer = 0.16;
        this.camShake = 0.24;
        this.hero.triggerSquash(0.66, 3.0);
        this.particles.shockwave(this.px, this.py, this.pz, 0xe03e32);
        this.particles.burst(this.px, this.py + 0.2, this.pz, 0x26313a, 10, 4.8);
        this.audio.groundPound();

        // Ground-pound smashes block directly underneath!
        if (this.groundBox && this.groundBox.tag === 'block' && this.groundBox.refIndex !== undefined) {
          this.triggerBlock(this.groundBox.refIndex);
        }
        // Ground-pound flattens nearby enemies!
        for (const en of this.enemies) {
          if (en.state === 'dead' || en.state === 'squashed') continue;
          if (Math.hypot(en.x - this.px, en.z - this.pz) < 2.6 && Math.abs(en.y - this.py) < 1.5) {
            this.defeatEnemy(en, true);
          }
        }
      } else {
        this.hero.triggerSquash(0.76, 2.2);
        this.particles.puff(this.px, this.py, this.pz, 5);
      }
    }

    // Running ink-dust footsteps
    const horizSpeed = Math.hypot(this.vx, this.vz);
    if (this.grounded && horizSpeed > 3.5) {
      this.footstepTimer -= dt;
      if (this.footstepTimer <= 0) {
        this.footstepTimer = horizSpeed > 9 ? 0.14 : 0.21;
        this.particles.puff(this.px, this.py, this.pz, 2);
      }
    }

    // Check Seal Switches
    for (const sw of this.switches) {
      if (sw.triggered) continue;
      if (Math.hypot(this.px - sw.x, this.pz - sw.z) < 1.15 && Math.abs(this.py - sw.y) < 0.75) {
        sw.triggered = true;
        sw.cap.position.y = 0.19;
        this.camShake = 0.18;
        this.particles.shockwave(sw.x, sw.y + 0.2, sw.z, 0xe03e32);
        this.particles.burst(sw.x, sw.y + 0.5, sw.z, 0xf5bc38, 12, 5.2);
        this.audio.foldClack(0);
        this.showPrompt('朱印开启！折纸长桥正在展开！', 2.4);
      }
    }

    // Check Lotus Bounce Pads
    for (const bp of this.bouncePads) {
      if (Math.hypot(this.px - bp.x, this.pz - bp.z) < 1.25 && Math.abs(this.py - bp.y) < 0.85 && this.vy <= 2.5) {
        this.vy = bp.power;
        this.grounded = false;
        this.gliding = false;
        this.poundState = 'none';
        bp.springAnim = 1;
        this.hero.triggerSquash(1.34, -3);
        this.particles.shockwave(bp.x, bp.y + 0.2, bp.z, 0xf26b6b);
        this.particles.burst(bp.x, bp.y + 0.4, bp.z, 0xffd966, 10, 5.0);
        this.audio.bounce();
      }
    }

    // Fall into misty abyss
    if (this.py < this.course.fallY) {
      this.audio.hurt();
      this.hasFeather = false;
      this.respawnPlayer(true);
      this.showPrompt('掉入墨云谷，已返回朱印位置！', 2.0);
      this.emitHud();
    }

    // Update Hero Visuals
    this.hero.root.position.set(this.px, this.py, this.pz);
    this.hero.update({
      dt,
      speed: horizSpeed,
      maxSpeed: WALK_SPEED,
      vy: this.vy,
      grounded: this.grounded,
      gliding: this.gliding,
      rolling: this.rollTimer > 0,
      groundPounding: this.poundState === 'windup' || this.poundState === 'drop',
      hurtTimer: this.hurtTimer,
      invulnTimer: this.invulnTimer,
      hasFeather: this.hasFeather,
      victory: false,
      facingYaw: this.facingYaw,
      turnDelta,
    });
  }

  private triggerBlock(idx: number) {
    const bl = this.blocks[idx];
    if (!bl || bl.used) return;
    bl.used = true;
    bl.bumpAnim = 1;
    this.audio.blockHit();
    this.particles.burst(bl.x, bl.y + 0.7, bl.z, 0xf5bc38, 10, 4.5);

    if (bl.reward === 'coins') {
      this.coinCount += 3;
      this.score += 300;
      this.audio.coin();
    } else if (bl.reward === 'star_burst') {
      this.coinCount += 5;
      this.score += 500;
      this.audio.starMedal();
      this.showPrompt('朱印福箱！获得 5 枚折纸金珠！', 2.0);
    } else if (bl.reward === 'feather') {
      const fMesh = makeCraneFeatherItem();
      fMesh.position.set(bl.x, bl.y + 0.75, bl.z);
      this.worldGroup.add(fMesh);
      this.pickups.push({
        mesh: fMesh,
        x: bl.x,
        y: bl.y + 0.85,
        z: bl.z,
        vy: 6.5,
        collected: false,
      });
      this.audio.powerup();
    }
    setBlockUsedVisual(bl.mesh);
    this.emitHud();
  }

  private updatePickups(dt: number) {
    for (const p of this.pickups) {
      if (p.collected) continue;
      p.vy = Math.max(-8, p.vy - 18 * dt);
      p.y += p.vy * dt;
      const floor = findShadowSurfaceY(p.x, p.y + 0.4, p.z, this.solids);
      if (floor !== null && p.y < floor + 0.65) {
        p.y = floor + 0.65;
        p.vy = 0;
      }
      p.mesh.position.set(p.x, p.y + Math.sin(this.timeSec * 5) * 0.14, p.z);
      p.mesh.rotation.y += dt * 2.8;

      if (Math.hypot(this.px - p.x, this.pz - p.z) < 1.15 && Math.abs(this.py + 0.7 - p.y) < 1.25) {
        p.collected = true;
        p.mesh.visible = false;
        this.hasFeather = true;
        this.hp = this.maxHp;
        this.score += 500;
        this.hero.triggerSquash(1.3, -2);
        this.particles.burst(p.x, p.y, p.z, 0xffd966, 16, 6.2);
        this.audio.powerup();
        this.showPrompt('获得【金鹤折羽】！长按空格享受超轻滑翔！', 3.0);
        this.emitHud();
      }
    }
  }

  private updateMovingPlatforms(dt: number) {
    const t = performance.now() * 0.001;
    for (const mp of this.movingPlatforms) {
      const prevX = (mp.box.minX + mp.box.maxX) * 0.5;
      const prevY = mp.box.maxY;
      const prevZ = (mp.box.minZ + mp.box.maxZ) * 0.5;

      const s = (Math.sin(t * mp.speed + mp.phase) + 1) * 0.5;
      const nx = mp.baseX + mp.dx * s;
      const ny = mp.baseY + mp.dy * s;
      const nz = mp.baseZ + mp.dz * s;

      mp.box.dx = nx - prevX;
      mp.box.dy = ny - prevY;
      mp.box.dz = nz - prevZ;
      mp.box.minX = nx - mp.w / 2;
      mp.box.maxX = nx + mp.w / 2;
      mp.box.minY = ny - mp.h;
      mp.box.maxY = ny;
      mp.box.minZ = nz - mp.d / 2;
      mp.box.maxZ = nz + mp.d / 2;
      mp.mesh.position.set(nx, ny, nz);
    }
    void dt;
  }

  private updateBridges(dt: number) {
    for (const seg of this.bridgeSegs) {
      const sw = this.switches.find((s) => s.id === seg.switchId);
      if (!sw || !sw.triggered) continue;
      if (seg.delay > 0) {
        seg.delay -= dt;
        continue;
      }
      if (!seg.pivot.visible) seg.pivot.visible = true;
      if (seg.progress < 1) {
        seg.progress = Math.min(1, seg.progress + dt * 3.8);
        // Overshoot elastic ease-out origami snap!
        const t = seg.progress;
        const ease = 1 - Math.pow(1 - t, 3) * Math.cos(t * Math.PI * 0.6);
        const angle = (1 - ease) * Math.PI;
        if (seg.dir === '+x') seg.pivot.rotation.z = angle;
        else if (seg.dir === '-x') seg.pivot.rotation.z = -angle;
        else if (seg.dir === '+z') seg.pivot.rotation.x = -angle;
        else seg.pivot.rotation.x = angle;

        if (!seg.clacked && seg.progress > 0.65) {
          seg.clacked = true;
          seg.box.active = true;
          this.audio.foldClack(seg.index + 1);
          const cx = (seg.box.minX + seg.box.maxX) * 0.5;
          const cz = (seg.box.minZ + seg.box.maxZ) * 0.5;
          this.particles.puff(cx, seg.box.maxY, cz, 5, 0xfcf7eb);
        }
      }
    }
  }

  private updateFlipPanels(dt: number) {
    if (this.flipPanels.length === 0) return;

    const beatDur = 0.68;
    this.beatTimer += dt;
    if (this.beatTimer >= beatDur) {
      this.beatTimer -= beatDur;
      this.beatCount = (this.beatCount + 1) % 4;
      if (this.beatCount === 0) {
        this.activeFlipGroup = this.activeFlipGroup === 0 ? 1 : 0;
        if (this.phase === 'play') this.audio.beatTick(true);
      } else {
        if (this.phase === 'play') this.audio.beatTick(false);
      }
    }

    for (const fp of this.flipPanels) {
      const solid = fp.group === this.activeFlipGroup;
      fp.box.active = solid;
      const targetAngle = solid ? 0 : Math.PI / 2;
      fp.angle += (targetAngle - fp.angle) * Math.min(1, dt * 16);
      fp.mesh.rotation.x = fp.angle;
      // Anticipation shudder right before flipping!
      const aboutToFlip = this.beatCount === 3 && this.beatTimer > beatDur * 0.55;
      fp.mesh.position.y = fp.baseY + (aboutToFlip && solid ? Math.sin(this.beatTimer * 55) * 0.05 : 0);
    }
  }

  private updateBouncePads(dt: number) {
    for (const bp of this.bouncePads) {
      if (bp.springAnim > 0) {
        bp.springAnim = Math.max(0, bp.springAnim - dt * 3.8);
        const s = 1 + Math.sin(bp.springAnim * Math.PI * 2) * 0.28 * bp.springAnim;
        bp.petals.scale.set(s, 1 / s, s);
      } else {
        bp.petals.scale.set(1, 1, 1);
      }
    }
  }

  private updateBlocks(dt: number) {
    for (const bl of this.blocks) {
      if (bl.bumpAnim > 0) {
        bl.bumpAnim = Math.max(0, bl.bumpAnim - dt * 5.5);
        bl.mesh.position.y = bl.y + Math.sin(bl.bumpAnim * Math.PI) * 0.36;
      } else {
        bl.mesh.position.y = bl.y;
      }
    }
  }

  private updateCollectiblesVisuals(dt: number) {
    const t = performance.now() * 0.001;
    for (const c of this.coins) {
      if (c.collected) continue;
      c.mesh.rotation.y = t * 2.6 + c.phase;
      c.mesh.position.y = c.y + Math.sin(t * 3.2 + c.phase) * 0.14;
    }
    for (const st of this.stars) {
      if (st.collected) continue;
      st.mesh.rotation.y = t * 1.9 + st.index;
      st.mesh.position.y = st.y + Math.sin(t * 2.5 + st.index) * 0.22;
    }
    void dt;
  }

  private updateCollectibleHits() {
    for (const c of this.coins) {
      if (c.collected) continue;
      if (Math.hypot(this.px - c.x, this.pz - c.z) < 0.95 && Math.abs(this.py + 0.72 - c.y) < 1.05) {
        c.collected = true;
        c.mesh.visible = false;
        this.coinCount++;
        this.score += 100;
        this.particles.burst(c.x, c.y, c.z, 0xf7c33c, 6, 3.6);
        this.audio.coin();
      }
    }

    for (const st of this.stars) {
      if (st.collected) continue;
      if (Math.hypot(this.px - st.x, this.pz - st.z) < 1.35 && Math.abs(this.py + 0.75 - st.y) < 1.45) {
        st.collected = true;
        st.mesh.visible = false;
        this.starFlags[st.index] = true;
        this.score += 1000;
        this.camShake = 0.16;
        this.particles.burst(st.x, st.y, st.z, 0xffcf40, 20, 6.8);
        this.particles.shockwave(st.x, st.y - 0.3, st.z, 0xf5bc38);
        this.audio.starMedal();
        const got = this.starFlags.filter(Boolean).length;
        this.showPrompt(`获得金色折纸大星印！（${got} / 3）`, 2.6);
        this.emitHud();
      }
    }
  }

  private updateEnemies(dt: number) {
    const t = performance.now() * 0.001;
    for (const en of this.enemies) {
      if (en.state === 'dead') {
        if (en.kind === 'crane') {
          en.respawnTimer -= dt;
          if (en.respawnTimer <= 0) {
            en.state = 'patrol';
            en.x = en.baseX;
            en.y = en.baseY;
            en.z = en.baseZ;
            en.vis.root.visible = true;
            en.vis.body.scale.set(1, 1, 1);
          }
        }
        continue;
      }

      if (en.state === 'squashed') {
        en.timer -= dt;
        if (en.timer <= 0) {
          en.state = 'dead';
          en.vis.root.visible = false;
        }
        continue;
      }

      if (en.state === 'patrol') {
        if (en.patrolX > 0) {
          en.x += en.dir * en.speed * dt;
          if (en.x > en.baseX + en.patrolX) {
            en.x = en.baseX + en.patrolX;
            en.dir = -1;
          } else if (en.x < en.baseX - en.patrolX) {
            en.x = en.baseX - en.patrolX;
            en.dir = 1;
          }
          en.vis.root.rotation.y = en.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
        } else if (en.patrolZ > 0) {
          en.z += en.dir * en.speed * dt;
          if (en.z > en.baseZ + en.patrolZ) {
            en.z = en.baseZ + en.patrolZ;
            en.dir = -1;
          } else if (en.z < en.baseZ - en.patrolZ) {
            en.z = en.baseZ - en.patrolZ;
            en.dir = 1;
          }
          en.vis.root.rotation.y = en.dir > 0 ? 0 : Math.PI;
        }

        if (en.kind === 'goomba') {
          const waddle = Math.sin(t * 11 + en.baseX);
          if (en.vis.partA && en.vis.partB) {
            en.vis.partA.position.z = 0.06 + waddle * 0.14;
            en.vis.partB.position.z = 0.06 - waddle * 0.14;
          }
          en.vis.body.rotation.z = waddle * 0.12;
        } else if (en.kind === 'crane') {
          en.y = en.baseY + Math.sin(t * 3.2 + en.baseX) * 0.45;
          const flap = Math.sin(t * 8.5) * 0.42;
          if (en.vis.partA && en.vis.partB) {
            en.vis.partA.rotation.z = flap;
            en.vis.partB.rotation.z = -flap;
          }
        }
      } else if (en.state === 'shell_slide') {
        en.x += en.vx * dt;
        en.z += en.vz * dt;
        en.vis.body.rotation.y += dt * 18;
        en.timer -= dt;
        if (en.timer <= 0) {
          en.state = 'dead';
          en.vis.root.visible = false;
          this.particles.burst(en.x, en.y + 0.4, en.z, 0x2c6f8a, 10, 4.5);
        }
        // Sliding shell bowls over other enemies!
        for (const other of this.enemies) {
          if (other === en || other.state === 'dead' || other.state === 'squashed') continue;
          if (Math.hypot(other.x - en.x, other.z - en.z) < 1.15 && Math.abs(other.y - en.y) < 1.2) {
            this.defeatEnemy(other, true);
          }
        }
      }

      en.vis.root.position.set(en.x, en.y, en.z);

      // Player <-> Enemy interaction
      const distXZ = Math.hypot(this.px - en.x, this.pz - en.z);
      const dy = this.py - en.y;
      const hitRadius = en.kind === 'crane' ? 1.18 : 0.92;
      if (distXZ < hitRadius && dy > -0.85 && dy < 1.38) {
        // Stomp check (descending or feet above waist) OR rolling attack!
        const isStomp = this.vy < 1.2 && dy > 0.32;
        if (isStomp || this.rollTimer > 0) {
          if (en.kind === 'beetle' && en.state === 'patrol') {
            // Fold beetle into shell!
            en.state = 'shell_idle';
            if (en.vis.partA) en.vis.partA.visible = false;
            en.vis.body.scale.set(1.12, 0.72, 1.12);
            this.vy = this.input.jumpHeld ? 16.4 : 12.8;
            this.grounded = false;
            this.hitstopTimer = 0.036;
            this.particles.burst(en.x, en.y + 0.5, en.z, 0xf5bc38, 10, 4.5);
            this.audio.stomp();
          } else if (en.state === 'shell_idle') {
            this.kickShell(en);
          } else {
            this.defeatEnemy(en, false);
            if (isStomp) {
              this.vy = this.input.jumpHeld ? 17.2 : en.kind === 'crane' ? 16.5 : 13.5;
              this.grounded = false;
              this.gliding = false;
              this.hero.triggerSquash(1.26, -2);
            }
          }
        } else if (en.state === 'shell_idle') {
          this.kickShell(en);
        } else if (this.invulnTimer <= 0) {
          this.hurtPlayer(en.x, en.z);
        }
      }
    }
  }

  private kickShell(en: EnemyRuntime) {
    en.state = 'shell_slide';
    en.timer = 2.8;
    const dx = en.x - this.px;
    const dz = en.z - this.pz;
    const len = Math.hypot(dx, dz) || 1;
    en.vx = (dx / len) * 14.5;
    en.vz = (dz / len) * 14.5;
    this.score += 200;
    this.audio.blockHit();
    this.particles.puff(en.x, en.y + 0.2, en.z, 6, 0xf5bc38);
  }

  private defeatEnemy(en: EnemyRuntime, instant: boolean) {
    this.score += 200;
    this.hitstopTimer = 0.038;
    this.particles.burst(en.x, en.y + 0.5, en.z, 0x263038, 12, 5.2);
    this.audio.stomp();
    if (en.kind === 'crane') {
      en.state = 'dead';
      en.vis.root.visible = false;
      en.respawnTimer = 2.8;
      return;
    }
    if (instant) {
      en.state = 'dead';
      en.vis.root.visible = false;
    } else {
      en.state = 'squashed';
      en.timer = 0.36;
      en.vis.body.scale.set(1.38, 0.22, 1.38);
    }
    this.emitHud();
  }

  private hurtPlayer(fromX: number, fromZ: number) {
    this.hurtTimer = 0.45;
    this.invulnTimer = 1.6;
    this.camShake = 0.22;
    this.audio.hurt();
    this.particles.burst(this.px, this.py + 0.8, this.pz, 0xe03e32, 10, 4.8);

    const dx = this.px - fromX;
    const dz = this.pz - fromZ;
    const len = Math.hypot(dx, dz) || 1;
    this.vx = (dx / len) * 7.5;
    this.vz = (dz / len) * 7.5;
    this.vy = 8.5;
    this.grounded = false;

    if (this.hasFeather) {
      this.hasFeather = false;
      this.showPrompt('金鹤折羽为你挡下了一次伤害！', 2.0);
    } else {
      this.hp -= 1;
      if (this.hp <= 0) {
        this.hp = this.maxHp;
        this.respawnPlayer(true);
        this.showPrompt('体力耗尽，已回到朱印旗处继续闯关！', 2.2);
      }
    }
    this.emitHud();
  }

  private updateGoalAndCheckpoint() {
    // Checkpoint Flag
    if (!this.checkpointReached) {
      const cp = this.course.checkpoint;
      if (Math.hypot(this.px - cp.x, this.pz - cp.z) < 1.8 && Math.abs(this.py - cp.y) < 2.2) {
        this.checkpointReached = true;
        if (this.checkpointBanner) {
          this.checkpointBanner.material = new THREE.MeshToonMaterial({
            map: getSealStampTexture(),
            color: 0xffffff,
          });
        }
        this.particles.burst(cp.x, cp.y + 2.4, cp.z, 0xe03e32, 16, 5.5);
        this.audio.checkpoint();
        this.showPrompt('已激活中途朱印存档旗！', 2.2);
        this.emitHud();
      }
    }

    // Goal Flagpole
    const g = this.course.goal;
    if (Math.hypot(this.px - g.x, this.pz - g.z) < 1.45 && this.py >= g.y - 0.5 && this.py <= g.y + this.goalPoleHeight + 1.5) {
      this.phase = 'clear';
      this.clearTimer = 0;
      const heightRatio = Math.max(0, Math.min(1, (this.py - g.y) / this.goalPoleHeight));
      if (heightRatio > 0.68) {
        this.clearRank = '金印 · 绝佳';
        this.clearFlagBonus = 2000;
      } else if (heightRatio > 0.35) {
        this.clearRank = '朱印 · 圆满';
        this.clearFlagBonus = 1000;
      } else {
        this.clearRank = '墨印 · 通关';
        this.clearFlagBonus = 500;
      }
      this.score += this.clearFlagBonus;
      this.px = g.x - 0.65;
      this.pz = g.z;
      this.vx = 0;
      this.vz = 0;
      this.vy = 0;
      this.particles.burst(g.x, this.py + 0.8, g.z, 0xffcf40, 26, 7.2);
      this.particles.burst(g.x, g.y + this.goalPoleHeight, g.z, 0xe03e32, 18, 6.0);
      this.audio.clearFanfare();
      this.emitHud();
    }
  }

  private updateClearSequence(dt: number) {
    this.clearTimer += dt;
    const g = this.course.goal;
    // Slide down flagpole then celebrate facing camera!
    if (this.py > g.y + 0.66) {
      this.py = Math.max(g.y + 0.66, this.py - dt * 6.5);
    }
    if (this.goalFlag) {
      const targetFlagY = 1.4;
      this.goalFlag.position.y += (targetFlagY - this.goalFlag.position.y) * Math.min(1, dt * 4.5);
    }
    this.hero.root.position.set(this.px, this.py, this.pz);
    this.hero.update({
      dt,
      speed: 0,
      maxSpeed: WALK_SPEED,
      vy: 0,
      grounded: true,
      gliding: false,
      rolling: false,
      groundPounding: false,
      hurtTimer: 0,
      invulnTimer: 0,
      hasFeather: this.hasFeather,
      victory: true,
      facingYaw: 0.25,
      turnDelta: 0,
    });

    // Dramatic celebratory zoom-in
    const targetCam = new THREE.Vector3(g.x + 2.2, g.y + 5.2, g.z + 10.5);
    const targetLook = new THREE.Vector3(g.x + 0.6, g.y + 2.4, g.z);
    this.camPos.lerp(targetCam, Math.min(1, dt * 3.5));
    this.camLook.lerp(targetLook, Math.min(1, dt * 4.5));
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);
  }

  private updateCamera(dt: number) {
    // Classic Mario 3D Land slight angle peek via Q / E
    const targetNudge = this.input.camLeftHeld ? -0.34 : this.input.camRightHeld ? 0.34 : 0;
    this.camYawNudge += (targetNudge - this.camYawNudge) * Math.min(1, dt * 7);

    const off = this.course.camOffset;
    const cosY = Math.cos(this.camYawNudge);
    const sinY = Math.sin(this.camYawNudge);
    const rx = off.x * cosY + off.z * sinY;
    const rz = -off.x * sinY + off.z * cosY;

    // Gentle forward lookahead so upcoming 3D platforms are always comfortably visible
    const leadX = Math.max(-1.5, Math.min(3.4, this.vx * 0.22 + 1.8));
    const desiredPos = new THREE.Vector3(this.px + rx + leadX * 0.4, this.py + off.y, this.pz + rz);
    const desiredLook = new THREE.Vector3(this.px + leadX, this.py + 1.25, this.pz - 0.6);

    const smooth = 1 - Math.exp(-6.2 * dt);
    this.camPos.lerp(desiredPos, smooth);
    this.camLook.lerp(desiredLook, 1 - Math.exp(-8.5 * dt));

    if (this.camShake > 0) {
      this.camShake = Math.max(0, this.camShake - dt * 1.4);
      const mag = this.camShake * 0.6;
      this.camera.position.set(
        this.camPos.x + (Math.random() - 0.5) * mag,
        this.camPos.y + (Math.random() - 0.5) * mag,
        this.camPos.z,
      );
    } else {
      this.camera.position.copy(this.camPos);
    }
    this.camera.lookAt(this.camLook);
  }

  private updateShadowAndLight() {
    // 1. Crisp Mario 3D Land contact drop-shadow directly below hero!
    const surfY = findShadowSurfaceY(this.px, this.py, this.pz, this.solids);
    if (surfY !== null) {
      this.hero.shadow.visible = true;
      this.hero.shadow.position.set(this.px, surfY + 0.028, this.pz);
      const h = Math.max(0, this.py - surfY);
      const scale = Math.max(0.42, 1.0 - h * 0.075);
      this.hero.shadow.scale.setScalar(scale);
    } else {
      this.hero.shadow.visible = false;
    }

    // 2. Follow shadow-casting sunlight with the player so shadows stay razor-sharp everywhere
    this.dirLight.position.set(this.px + 12, this.py + 22, this.pz + 14);
    this.dirLight.target.position.set(this.px, this.py, this.pz);
    this.dirLight.target.updateMatrixWorld();
  }

  syncHud() {
    this.emitHud();
  }

  private emitHud() {
    this.onHud({
      courseCode: this.course.code,
      courseTitle: this.course.title,
      courseIndex: this.courseIndex,
      courseCount: COURSES.length,
      coins: this.coinCount,
      stars: [...this.starFlags] as [boolean, boolean, boolean],
      hp: this.hp,
      maxHp: this.maxHp,
      hasFeather: this.hasFeather,
      score: this.score,
      timeSec: this.timeSec,
      checkpointReached: this.checkpointReached,
      muted: this.audio.muted,
      phase: this.phase,
      clearRank: this.clearRank,
      clearFlagBonus: this.clearFlagBonus,
      promptText: this.promptText,
    });
  }

  private render() {
    this.renderer.render(this.scene, this.camera);
  }
}
