import * as THREE from 'three';
import { damp } from '../util';
import { feltClone } from './paper';

export type FaceKind = 'idle' | 'blink' | 'happy' | 'hurt' | 'aim' | 'star';

const SKIN = 0xffe6c4;
const TUNIC = 0x62b8dc;
const HAIR = 0x6b4630;
const SHOE = 0x9c6b43;

/**
 * 球球 = 纸做的小男孩（幼年马里奥式幼儿比例）：
 * 大头圆脸（油墨贴花五官）+ 纸卷呆毛（情感天线）+ 短手短脚 + 连体衫。
 * 折纸世界观自洽：他是刚从世界之书里被折出来的纸男孩。
 */
export class Qiuqiu {
  readonly group = new THREE.Group();
  private bodyRoot = new THREE.Group();
  private head: THREE.Mesh;
  private face: THREE.Mesh;
  private faceCanvas: HTMLCanvasElement;
  private faceTex: THREE.CanvasTexture;
  private curl: THREE.Mesh;
  private armL: THREE.Group;
  private armR: THREE.Group;
  private legL: THREE.Group;
  private legR: THREE.Group;
  readonly shadow: THREE.Mesh;

  private faceKind: FaceKind = 'idle';
  private blinkT = 2;
  private blinkHold = 0;
  private happyT = 0;
  private runPhase = 0;
  private sq = 1;
  private sqVel = 0;
  private facing: 1 | -1 = 1;

  constructor() {
    // 手工世界原则：角色用毛毡质感（软、绒），与硬质纸板场景形成材质对比
    const paper = (color: number) =>
      new THREE.MeshStandardMaterial({ color, map: feltClone(2.5, 2.5), roughness: 1, metalness: 0 });

    // ---- 腿（枢轴在髋部，摆动用）----
    const mkLeg = (x: number) => {
      const pivot = new THREE.Group();
      pivot.position.set(x, -0.15, 0);
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.06, 0.24, 6), paper(TUNIC));
      leg.position.y = -0.12;
      const foot = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.08, 0.2), paper(SHOE));
      foot.position.set(0, -0.24, 0.035);
      pivot.add(leg, foot);
      this.bodyRoot.add(pivot);
      return pivot;
    };
    this.legL = mkLeg(-0.12);
    this.legR = mkLeg(0.12);

    // ---- 身体（连体衫）----
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.19, 0.36, 7), paper(TUNIC));
    torso.position.y = -0.02;
    this.bodyRoot.add(torso);
    const bib = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.14, 0.05), paper(0xfdfaf2));
    bib.position.set(0, 0.02, 0.17);
    this.bodyRoot.add(bib);

    // ---- 手臂（枢轴在肩部）----
    const mkArm = (x: number) => {
      const pivot = new THREE.Group();
      pivot.position.set(x, 0.1, 0);
      const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.05, 0.24, 6), paper(TUNIC));
      arm.position.y = -0.12;
      const hand = new THREE.Mesh(new THREE.IcosahedronGeometry(0.07, 0), paper(SKIN));
      hand.position.y = -0.25;
      pivot.add(arm, hand);
      pivot.rotation.z = x < 0 ? 0.25 : -0.25;
      this.bodyRoot.add(pivot);
      return pivot;
    };
    this.armL = mkArm(-0.27);
    this.armR = mkArm(0.27);

    // ---- 大头（幼儿比例 1:1 头身）----
    this.head = new THREE.Mesh(new THREE.IcosahedronGeometry(0.32, 1), paper(SKIN));
    this.head.position.y = 0.3;
    this.bodyRoot.add(this.head);

    // ---- 纸剪刘海 + 呆毛 ----
    const fringeMat = paper(HAIR);
    for (const fx of [-0.12, 0, 0.12]) {
      const f = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.16, 4), fringeMat);
      f.position.set(fx, 0.52, 0.2);
      f.rotation.x = -1.9;
      this.bodyRoot.add(f);
    }
    this.curl = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.03, 8, 14, Math.PI * 1.3), paper(HAIR));
    this.curl.position.set(0, 0.6, 0);
    this.curl.rotation.z = -0.5;
    this.bodyRoot.add(this.curl);

    // ---- 油墨贴花脸 ----
    this.faceCanvas = document.createElement('canvas');
    this.faceCanvas.width = this.faceCanvas.height = 256;
    this.faceTex = new THREE.CanvasTexture(this.faceCanvas);
    this.faceTex.colorSpace = THREE.SRGBColorSpace;
    this.face = new THREE.Mesh(
      new THREE.PlaneGeometry(0.52, 0.52),
      new THREE.MeshBasicMaterial({ map: this.faceTex, transparent: true, depthWrite: false }),
    );
    this.face.position.set(0, 0.31, 0.315);
    this.bodyRoot.add(this.face);
    this.drawFace('idle');

    this.group.add(this.bodyRoot);

    // ---- 贴纸阴影（挂场景根）----
    this.shadow = new THREE.Mesh(
      new THREE.CircleGeometry(0.5, 20),
      new THREE.MeshBasicMaterial({ color: 0x2a2418, transparent: true, opacity: 0.2, depthWrite: false }),
    );
    this.shadow.rotation.x = -Math.PI / 2;
  }

  setFace(kind: FaceKind, hold = 0) {
    this.faceKind = kind;
    this.drawFace(kind);
    if (hold > 0) this.happyT = hold;
  }

  squash(stretch: boolean) {
    this.sq = stretch ? 1.22 : 0.78;
    this.sqVel = 0;
  }

  private drawFace(kind: FaceKind) {
    const g = this.faceCanvas.getContext('2d')!;
    g.clearRect(0, 0, 256, 256);
    const eye = (cx: number, mode: 'open' | 'blink' | 'happy' | 'hurt' | 'aim' | 'star') => {
      g.save();
      g.translate(cx, 100);
      if (mode === 'blink') {
        g.strokeStyle = '#1a1a1a';
        g.lineWidth = 8;
        g.beginPath();
        g.moveTo(-20, 0);
        g.lineTo(20, 0);
        g.stroke();
      } else if (mode === 'happy') {
        g.strokeStyle = '#1a1a1a';
        g.lineWidth = 9;
        g.beginPath();
        g.arc(0, 12, 20, Math.PI * 1.15, Math.PI * 1.85);
        g.stroke();
      } else if (mode === 'hurt') {
        g.strokeStyle = '#1a1a1a';
        g.lineWidth = 9;
        g.lineCap = 'round';
        for (const s of [-1, 1]) {
          g.beginPath();
          g.moveTo(-16 * s, -12);
          g.lineTo(14 * s, 0);
          g.lineTo(-16 * s, 12);
          g.stroke();
        }
      } else {
        g.fillStyle = '#1a1a1a';
        g.beginPath();
        g.ellipse(0, 0, 19, 24, 0, 0, Math.PI * 2);
        g.fill();
        if (mode === 'star') {
          g.fillStyle = '#fff';
          this.miniStar(g, 0, 0, 9);
        } else {
          g.fillStyle = '#fff';
          g.beginPath();
          g.arc(7, -8, 6.5, 0, Math.PI * 2);
          g.fill();
        }
      }
      g.restore();
    };
    eye(82, 'open');
    eye(174, kind === 'aim' ? 'blink' : 'open');
    // 脸颊红晕
    g.fillStyle = 'rgba(245,120,140,0.7)';
    for (const cx of [56, 200]) {
      g.beginPath();
      g.ellipse(cx, 152, 17, 12, 0, 0, Math.PI * 2);
      g.fill();
    }
    // 嘴
    g.strokeStyle = '#1a1a1a';
    g.lineWidth = 7;
    g.lineCap = 'round';
    g.beginPath();
    if (kind === 'hurt') {
      g.arc(128, 186, 12, Math.PI * 1.15, Math.PI * 1.85);
    } else {
      g.arc(128, 168, 14, Math.PI * 0.15, Math.PI * 0.85);
    }
    g.stroke();
    this.faceTex.needsUpdate = true;
  }

  private miniStar(g: CanvasRenderingContext2D, cx: number, cy: number, r: number) {
    g.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = (Math.PI / 5) * i - Math.PI / 2;
      const rr = i % 2 === 0 ? r : r * 0.45;
      const x = cx + Math.cos(a) * rr;
      const y = cy + Math.sin(a) * rr;
      if (i === 0) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    g.closePath();
    g.fill();
  }

  update(
    dt: number,
    s: { vx: number; vy: number; onGround: boolean; facing: 1 | -1; hurtT: number; aiming: boolean; frozen: boolean },
  ) {
    this.facing = s.facing;

    // 跑动循环：小短腿倒腾 + 手臂摆
    const speed = Math.abs(s.vx);
    if (s.onGround && speed > 0.4) {
      this.runPhase += speed * dt * 2.7;
      const amp = Math.min(1, speed / 4) * 0.8;
      const sw = Math.sin(this.runPhase);
      this.legL.rotation.x = damp(this.legL.rotation.x, sw * amp, 22, dt);
      this.legR.rotation.x = damp(this.legR.rotation.x, -sw * amp, 22, dt);
      this.armL.rotation.x = damp(this.armL.rotation.x, -sw * amp * 0.8, 22, dt);
      this.armR.rotation.x = damp(this.armR.rotation.x, sw * amp * 0.8, 22, dt);
    } else if (!s.onGround) {
      // 空中：收腿张手
      this.legL.rotation.x = damp(this.legL.rotation.x, s.vy > 0 ? -0.5 : 0.35, 10, dt);
      this.legR.rotation.x = damp(this.legR.rotation.x, s.vy > 0 ? 0.3 : 0.5, 10, dt);
      this.armL.rotation.x = damp(this.armL.rotation.x, s.vy > 0 ? -2.1 : -0.6, 10, dt);
      this.armR.rotation.x = damp(this.armR.rotation.x, s.vy > 0 ? -2.1 : -0.6, 10, dt);
    } else {
      for (const l of [this.legL, this.legR]) l.rotation.x = damp(l.rotation.x, 0, 16, dt);
      for (const a of [this.armL, this.armR]) a.rotation.x = damp(a.rotation.x, 0, 16, dt);
    }

    // 压扁弹簧（落在整体 scale 上）
    this.sqVel += (1 - this.sq) * 160 * dt;
    this.sqVel *= Math.exp(-14 * dt);
    this.sq += this.sqVel * dt;
    this.bodyRoot.scale.set(
      this.facing / Math.sqrt(this.sq),
      this.sq,
      1 / Math.sqrt(this.sq),
    );
    // 前倾
    this.bodyRoot.rotation.z = damp(this.bodyRoot.rotation.z, -s.vx * 0.03 * this.facing, 10, dt);

    // 呆毛（情感天线）
    let lean = -s.vx * 0.1;
    let droop = 0;
    if (s.hurtT > 0) droop = 1;
    else if (!s.onGround) lean += s.vy > 0 ? -0.5 : 0.15;
    else if (speed > 1) lean += -0.35 * this.facing;
    this.curl.rotation.z = damp(this.curl.rotation.z, -0.5 + lean, 14, dt);
    this.curl.scale.y = damp(this.curl.scale.y, 1 - droop * 0.5, 10, dt);

    // 表情状态机
    if (s.hurtT > 0) {
      if (this.faceKind !== 'hurt') this.setFace('hurt');
    } else if (this.happyT > 0) {
      this.happyT -= dt;
      if (this.faceKind !== 'happy') this.setFace('happy');
    } else if (s.aiming) {
      if (this.faceKind !== 'aim') this.setFace('aim');
    } else {
      if (this.faceKind !== 'idle' && this.faceKind !== 'blink') this.setFace('idle');
      this.blinkT -= dt;
      if (this.blinkT <= 0) {
        this.blinkHold = 0.12;
        this.blinkT = 2 + Math.random() * 2.5;
        this.drawFace('blink');
        this.faceKind = 'blink';
      }
    }
    if (this.blinkHold > 0) {
      this.blinkHold -= dt;
      if (this.blinkHold <= 0 && this.faceKind === 'blink') this.setFace('idle');
    }
  }

  setShadow(x: number, topY: number, alpha: number) {
    this.shadow.visible = alpha > 0.01;
    this.shadow.position.set(x, topY + 0.02, 0.62);
    const mat = this.shadow.material as THREE.MeshBasicMaterial;
    mat.opacity = 0.22 * alpha;
    const k = 0.75 + 0.25 * alpha;
    this.shadow.scale.set(k, k, k);
  }
}
