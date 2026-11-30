import * as THREE from 'three';
import { COLORS, CFG } from '../config';
import { damp } from '../util';

export type FaceKind = 'idle' | 'blink' | 'happy' | 'hurt' | 'aim' | 'star';

/**
 * 球球灰盒形象（规范见 docs/03 §1.1）：
 * 低模圆团 + 油墨贴花脸（UV 换帧）+ 纸卷呆毛（情感天线）+ 贴纸阴影。
 */
export class Qiuqiu {
  readonly group = new THREE.Group();
  private body: THREE.Mesh;
  private face: THREE.Mesh;
  private faceCanvas: HTMLCanvasElement;
  private faceTex: THREE.CanvasTexture;
  private hair: THREE.Mesh;
  readonly shadow: THREE.Mesh;

  private faceKind: FaceKind = 'idle';
  private blinkT = 2;
  private blinkHold = 0;
  private happyT = 0;
  private rollAngle = 0;
  private sq = 1; // squashY：1 正常，<1 压扁，>1 拉伸
  private sqVel = 0;

  constructor() {
    // 身体：低模二十面体，flat shading 模拟折纸面
    const bodyGeo = new THREE.IcosahedronGeometry(0.48, 1);
    const bodyMat = new THREE.MeshStandardMaterial({
      color: COLORS.qiuqiu,
      roughness: 0.85,
      metalness: 0,
      flatShading: true,
    });
    this.body = new THREE.Mesh(bodyGeo, bodyMat);
    this.group.add(this.body);

    // 脸：印刷贴花平面（不随身体滚动）
    this.faceCanvas = document.createElement('canvas');
    this.faceCanvas.width = this.faceCanvas.height = 256;
    this.faceTex = new THREE.CanvasTexture(this.faceCanvas);
    this.faceTex.colorSpace = THREE.SRGBColorSpace;
    const faceMat = new THREE.MeshBasicMaterial({
      map: this.faceTex,
      transparent: true,
      depthWrite: false,
    });
    this.face = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.62), faceMat);
    this.face.position.set(0, 0.05, 0.44);
    this.group.add(this.face);
    this.drawFace('idle');

    // 呆毛：纸卷（半环面）
    const hairGeo = new THREE.TorusGeometry(0.13, 0.032, 8, 14, Math.PI * 1.25);
    this.hair = new THREE.Mesh(hairGeo, new THREE.MeshStandardMaterial({ color: 0xead9a8, roughness: 0.9 }));
    this.hair.position.set(0, 0.46, 0);
    this.hair.rotation.z = -0.4;
    this.group.add(this.hair);

    // 贴纸阴影（挂到场景根，跟随地面）
    const shGeo = new THREE.CircleGeometry(0.5, 20);
    const shMat = new THREE.MeshBasicMaterial({ color: 0x201a12, transparent: true, opacity: 0.2, depthWrite: false });
    this.shadow = new THREE.Mesh(shGeo, shMat);
    this.shadow.rotation.x = -Math.PI / 2;
  }

  setFace(kind: FaceKind, hold = 0) {
    this.faceKind = kind;
    this.drawFace(kind);
    if (hold > 0) this.happyT = hold;
  }

  squash(stretch: boolean) {
    this.sq = stretch ? 1.28 : 0.68;
    this.sqVel = 0;
  }

  private drawFace(kind: FaceKind) {
    const g = this.faceCanvas.getContext('2d')!;
    g.clearRect(0, 0, 256, 256);
    const eye = (cx: number, closed: 'open' | 'blink' | 'happy' | 'hurt' | 'aim' | 'star') => {
      g.save();
      g.translate(cx, 96);
      if (closed === 'blink') {
        g.strokeStyle = '#1a1a1a';
        g.lineWidth = 8;
        g.beginPath();
        g.moveTo(-20, 0);
        g.lineTo(20, 0);
        g.stroke();
      } else if (closed === 'happy') {
        g.strokeStyle = '#1a1a1a';
        g.lineWidth = 9;
        g.beginPath();
        g.arc(0, 12, 20, Math.PI * 1.15, Math.PI * 1.85);
        g.stroke();
      } else if (closed === 'hurt') {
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
        // 普通豆豆眼
        g.fillStyle = '#1a1a1a';
        g.beginPath();
        g.ellipse(0, 0, 17, 22, 0, 0, Math.PI * 2);
        g.fill();
        if (closed === 'star') {
          g.fillStyle = '#fff';
          this.drawMiniStar(g, 0, 0, 8);
        } else {
          g.fillStyle = '#fff';
          g.beginPath();
          g.arc(6, -7, 6, 0, Math.PI * 2);
          g.fill();
        }
      }
      g.restore();
    };
    eye(84, 'open');
    eye(172, kind === 'aim' ? 'blink' : 'open');
    // 脸颊红晕
    g.fillStyle = 'rgba(240,130,150,0.65)';
    for (const cx of [64, 192]) {
      g.beginPath();
      g.ellipse(cx, 148, 15, 11, 0, 0, Math.PI * 2);
      g.fill();
    }
    // 嘴
    g.strokeStyle = '#1a1a1a';
    g.lineWidth = 7;
    g.lineCap = 'round';
    g.beginPath();
    if (kind === 'hurt') {
      g.arc(128, 176, 12, Math.PI * 1.15, Math.PI * 1.85);
      g.stroke();
    } else {
      g.arc(128, 162, 14, Math.PI * 0.15, Math.PI * 0.85);
      g.stroke();
    }
    this.faceTex.needsUpdate = true;
  }

  private drawMiniStar(g: CanvasRenderingContext2D, cx: number, cy: number, r: number) {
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
    // 滚动：位移/半径
    if (!s.frozen) this.rollAngle += (s.vx * dt) / 0.48;
    this.body.rotation.z = -this.rollAngle;

    // 压扁弹簧回到 1
    this.sqVel += (1 - this.sq) * 160 * dt;
    this.sqVel *= Math.exp(-14 * dt);
    this.sq += this.sqVel * dt;
    this.body.scale.set(1 / Math.sqrt(this.sq), this.sq, 1 / Math.sqrt(this.sq));
    this.face.scale.y = 1; // 脸不压扁，保持可读

    // 呆毛（情感天线）
    let hairLean = -s.vx * 0.12;
    let hairDroop = 0;
    if (s.hurtT > 0) {
      hairLean = 0;
      hairDroop = 1;
    } else if (!s.onGround) {
      hairLean += s.vy > 0 ? -0.45 * s.facing : 0.15;
    } else if (Math.abs(s.vx) > 1) {
      hairLean += -0.3 * s.facing;
    }
    this.hair.rotation.z = damp(this.hair.rotation.z, -0.4 + hairLean, 14, dt);
    const droopScale = damp(this.hair.scale.y, 1 - hairDroop * 0.45, 10, dt);
    this.hair.scale.y = droopScale;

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

/** 玩家碰撞盒常量 */
export const PLAYER_HALF_W = CFG.playerW / 2;
export const PLAYER_HALF_H = CFG.playerH / 2;
