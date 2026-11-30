import * as THREE from 'three';
import { damp } from '../util';
import {
  feltMaterial,
  paperMaterial,
  shinyMaterial,
  softShadowTexture,
  corrugatedTexture,
  washiTapeMaterial,
  woodStickMaterial,
} from './paper';

export type FaceKind = 'idle' | 'blink' | 'happy' | 'hurt' | 'aim' | 'star';

const SKIN = 0xffe5c4;
const TUNIC = 0x55b6e2;
const HAIR_MAIN = 0x6b4128;
const HAIR_LIGHT = 0x825133;
const SHOE_UPPER = 0x9c6239;
const SHOE_SOLE = 0xfff7e6;

/**
 * 球球（Qiuqiu）重点精修建模：
 * 严格遵循 03 文档造型规范与 IP 红线（1:1 幼年比例、无帽、无背带、无字母标）：
 * 1. 婴儿肥圆润头部（LatheGeometry 雕塑轮廓）+ 立体小鼻头 + 双层小耳朵
 * 2. 512×512 弧面贴合油墨表情贴花（含表情眉毛、双层高光眼、水彩腮红斜线、6 种生动表情）
 * 3. 层叠手工剪纸头发（后脑重叠剪纸发瓣 + 5 片弧形纸剪刘海 + 鬓角 + 真纸带卷曲呆毛）
 * 4. 梨形软绒毛毡连体衫 + 白色花边小领口 + 手缝星星刺绣波浪小围兜 + 十字线四孔木扣
 * 5. 背后牛皮瓦楞纸折纸小背袋（带胶带补丁、木扣，袋口实时显示 0~4 卷彩色纸团库存）
 * 6. 二段跳 / 悬浮时从背后展开扑扇的白色折纸小翅膀（折翼二段跳）
 * 7. 卷袖口短臂小圆手 + 奶油厚底搭扣手工毛毡小靴子 + 3/4 立体转身（告别扁平镜像翻面）
 */
export class Qiuqiu {
  readonly group = new THREE.Group();
  private bodyRoot = new THREE.Group();
  private headPivot = new THREE.Group();
  private faceCanvas: HTMLCanvasElement;
  private faceTex: THREE.CanvasTexture;
  private curlPivot: THREE.Group;
  private armL: THREE.Group;
  private armR: THREE.Group;
  private legL: THREE.Group;
  private legR: THREE.Group;
  private packPivot: THREE.Group;
  private packRolls: THREE.Mesh[] = [];
  private wingL: THREE.Group;
  private wingR: THREE.Group;
  readonly shadow: THREE.Mesh;

  private faceKind: FaceKind = 'idle';
  private blinkT = 2.2;
  private blinkHold = 0;
  private happyT = 0;
  private runPhase = 0;
  private idleT = 0;
  private sq = 1;
  private sqVel = 0;
  private yaw = 0.44;
  private curlAngle = 0;
  private curlVel = 0;
  private wingOpen = 0;
  private wingBurstT = 0;
  private wingFlapT = 0;

  constructor() {
    const soft = (color: number, rep = 2.4) => feltMaterial(color, { repeatX: rep, repeatY: rep });
    const crisp = (color: number) => paperMaterial(color);

    // ==================== 1. 短腿 + 双色奶油底手工毛毡小靴子 ====================
    const mkLeg = (x: number) => {
      const pivot = new THREE.Group();
      pivot.position.set(x, -0.15, 0);

      // 蓝毛毡小裤腿
      const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.11, 6, 10), soft(TUNIC, 1.5));
      leg.position.y = -0.095;
      leg.castShadow = true;
      pivot.add(leg);

      // 手工小鞋组
      const shoe = new THREE.Group();
      shoe.position.set(0, -0.225, 0.032);

      // 奶油厚纸板/橡胶鞋底
      const sole = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.064, 0.09, 6, 10),
        crisp(SHOE_SOLE),
      );
      sole.rotation.x = Math.PI / 2;
      sole.scale.set(1.06, 1.04, 0.52);
      sole.position.y = -0.032;
      sole.castShadow = true;
      shoe.add(sole);

      // 栗棕毛毡圆头鞋面
      const upper = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.06, 0.08, 6, 10),
        soft(SHOE_UPPER, 1.6),
      );
      upper.rotation.x = Math.PI / 2;
      upper.scale.set(1.0, 1.0, 0.85);
      upper.position.y = 0.004;
      upper.castShadow = true;
      shoe.add(upper);

      // 鞋背奶油色搭扣条 + 迷你小扣
      const strap = new THREE.Mesh(
        new THREE.BoxGeometry(0.115, 0.022, 0.034),
        crisp(SHOE_SOLE),
      );
      strap.position.set(0, 0.044, 0.01);
      shoe.add(strap);

      const strapBtn = new THREE.Mesh(
        new THREE.CylinderGeometry(0.015, 0.015, 0.014, 10),
        shinyMaterial(0xffcf48),
      );
      strapBtn.position.set(x < 0 ? -0.056 : 0.056, 0.044, 0.01);
      strapBtn.rotation.z = Math.PI / 2;
      shoe.add(strapBtn);

      pivot.add(shoe);
      this.bodyRoot.add(pivot);
      return pivot;
    };
    this.legL = mkLeg(-0.115);
    this.legR = mkLeg(0.115);

    // ==================== 2. 梨形圆肚毛毡连体衫 + 花边领 + 刺绣波浪小围兜 ====================
    const torsoPts = [
      new THREE.Vector2(0.0, -0.22),
      new THREE.Vector2(0.14, -0.21),
      new THREE.Vector2(0.225, -0.14),
      new THREE.Vector2(0.24, -0.04),
      new THREE.Vector2(0.215, 0.07),
      new THREE.Vector2(0.165, 0.145),
      new THREE.Vector2(0.11, 0.175),
      new THREE.Vector2(0.0, 0.18),
    ];
    const torso = new THREE.Mesh(new THREE.LatheGeometry(torsoPts, 18), soft(TUNIC, 2.2));
    torso.position.y = -0.01;
    torso.castShadow = true;
    torso.receiveShadow = true;
    this.bodyRoot.add(torso);

    // 领口白色花边剪纸小翻领（6 片小半圆花瓣绕颈一圈）
    const collarMat = crisp(0xfffdf6);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const petal = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.018, 10), collarMat);
      petal.position.set(Math.cos(a) * 0.125, 0.145, Math.sin(a) * 0.125);
      petal.rotation.z = -Math.cos(a) * 0.32;
      petal.rotation.x = Math.sin(a) * 0.32;
      this.bodyRoot.add(petal);
    }

    // 胸前手工波浪边小围兜（带红色手缝小星星刺绣贴图 + 四孔木扣）
    const bibShape = new THREE.Shape();
    bibShape.moveTo(-0.135, 0.085);
    bibShape.lineTo(0.135, 0.085);
    bibShape.lineTo(0.145, -0.035);
    bibShape.quadraticCurveTo(0.095, -0.115, 0.045, -0.075);
    bibShape.quadraticCurveTo(0, -0.13, -0.045, -0.075);
    bibShape.quadraticCurveTo(-0.095, -0.115, -0.145, -0.035);
    bibShape.closePath();

    const bib = new THREE.Mesh(
      new THREE.ExtrudeGeometry(bibShape, {
        depth: 0.026,
        bevelEnabled: true,
        bevelThickness: 0.009,
        bevelSize: 0.008,
        bevelSegments: 2,
      }),
      crisp(0xfffdf6),
    );
    bib.position.set(0, 0.035, 0.195);
    bib.rotation.x = -0.1;
    bib.castShadow = true;
    this.bodyRoot.add(bib);

    // 围兜中心红线小星星刺绣贴花
    const emblem = new THREE.Mesh(
      new THREE.PlaneGeometry(0.14, 0.14),
      new THREE.MeshBasicMaterial({ map: bibEmblemTexture(), transparent: true, depthWrite: false }),
    );
    emblem.position.set(0, 0.01, 0.236);
    emblem.rotation.x = -0.1;
    this.bodyRoot.add(emblem);

    // 围兜顶端的四孔暖黄手工小扣子（带白色十字缝线）
    const bibBtn = new THREE.Mesh(
      new THREE.CylinderGeometry(0.034, 0.034, 0.024, 14),
      shinyMaterial(0xffcf48),
    );
    bibBtn.rotation.x = Math.PI / 2 - 0.1;
    bibBtn.position.set(0, 0.092, 0.228);
    this.bodyRoot.add(bibBtn);
    for (const rot of [Math.PI / 4, -Math.PI / 4]) {
      const th = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.005, 0.005), collarMat);
      th.position.set(0, 0.092, 0.243);
      th.rotation.z = rot;
      this.bodyRoot.add(th);
    }

    // ==================== 3. 背后牛皮瓦楞纸折纸小背袋 + 实时纸团卷库存 ====================
    this.packPivot = new THREE.Group();
    this.packPivot.position.set(0, 0.01, -0.2);

    const packBody = new THREE.Mesh(
      new THREE.BoxGeometry(0.26, 0.24, 0.13),
      new THREE.MeshStandardMaterial({
        color: 0xdca96e,
        map: corrugatedTexture(),
        roughness: 0.9,
      }),
    );
    packBody.castShadow = true;
    packBody.receiveShadow = true;
    this.packPivot.add(packBody);

    // 折纸三角翻盖
    const flapShape = new THREE.Shape();
    flapShape.moveTo(-0.135, 0.06);
    flapShape.lineTo(0.135, 0.06);
    flapShape.lineTo(0, -0.08);
    flapShape.closePath();
    const flap = new THREE.Mesh(
      new THREE.ExtrudeGeometry(flapShape, { depth: 0.02, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.005 }),
      crisp(0xebbf85),
    );
    flap.position.set(0, 0.06, -0.072);
    flap.rotation.y = Math.PI;
    flap.castShadow = true;
    this.packPivot.add(flap);

    // 翻盖小木扣 + 角落一小条和纸胶带
    const toggle = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.022, 10), woodStickMaterial(0x9a6536));
    toggle.rotation.x = Math.PI / 2;
    toggle.position.set(0, 0.0, -0.088);
    this.packPivot.add(toggle);

    const packTape = new THREE.Mesh(
      new THREE.PlaneGeometry(0.11, 0.042),
      washiTapeMaterial('#ffe4e8', 'rgba(229,67,75,0.28)'),
    );
    packTape.position.set(0.085, -0.075, -0.068);
    packTape.rotation.y = Math.PI;
    packTape.rotation.z = 0.45;
    this.packPivot.add(packTape);

    // 袋口探出的 4 卷迷你彩纸卷（对应纸团库存 0~4）
    const rollCols = [0xfff8e6, 0xf5a2be, 0xffd55a, 0x8ad680];
    for (let i = 0; i < 4; i++) {
      const roll = new THREE.Mesh(
        new THREE.CylinderGeometry(0.028, 0.028, 0.14, 10),
        crisp(rollCols[i]),
      );
      roll.position.set(-0.075 + i * 0.05, 0.135, (i % 2 === 0 ? 1 : -1) * 0.015);
      roll.rotation.z = (i - 1.5) * 0.14;
      roll.castShadow = true;
      this.packPivot.add(roll);
      this.packRolls.push(roll);
    }
    this.bodyRoot.add(this.packPivot);

    // ==================== 4. 二段跳 / 悬浮白色折纸小翅膀（平时收起） ====================
    const makeWing = (side: -1 | 1) => {
      const pivot = new THREE.Group();
      pivot.position.set(side * 0.14, 0.08, -0.2);

      const wingShape = new THREE.Shape();
      wingShape.moveTo(0, 0);
      wingShape.lineTo(side * 0.34, 0.17);
      wingShape.lineTo(side * 0.28, 0.03);
      wingShape.lineTo(side * 0.32, -0.03);
      wingShape.lineTo(side * 0.18, -0.09);
      wingShape.lineTo(0, -0.06);
      wingShape.closePath();

      const mesh = new THREE.Mesh(
        new THREE.ExtrudeGeometry(wingShape, { depth: 0.018, bevelEnabled: true, bevelThickness: 0.005, bevelSize: 0.004 }),
        crisp(0xfffdf7),
      );
      mesh.castShadow = true;
      pivot.add(mesh);
      pivot.scale.setScalar(0.01);
      pivot.visible = false;
      this.bodyRoot.add(pivot);
      return pivot;
    };
    this.wingL = makeWing(-1);
    this.wingR = makeWing(1);

    // ==================== 5. 卷袖口短手 + 软绒小圆手 ====================
    const mkArm = (x: number) => {
      const pivot = new THREE.Group();
      pivot.position.set(x, 0.105, 0.01);
      const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.054, 0.115, 6, 10), soft(TUNIC, 1.5));
      arm.position.y = -0.085;
      arm.castShadow = true;

      // 白色卷袖口
      const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.018, 8, 12), collarMat);
      cuff.rotation.x = Math.PI / 2;
      cuff.position.y = -0.145;

      // 圆滚滚小手 + 迷你大拇指
      const hand = new THREE.Mesh(new THREE.SphereGeometry(0.068, 12, 10), soft(SKIN, 1.2));
      hand.position.y = -0.205;
      hand.castShadow = true;

      const thumb = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 6), soft(SKIN, 1.0));
      thumb.position.set(x < 0 ? 0.052 : -0.052, 0.015, 0.038);
      hand.add(thumb);

      pivot.add(arm, cuff, hand);
      pivot.rotation.z = x < 0 ? 0.3 : -0.3;
      this.bodyRoot.add(pivot);
      return pivot;
    };
    this.armL = mkArm(-0.245);
    this.armR = mkArm(0.245);

    // ==================== 6. 婴儿肥雕塑圆头 + 立体鼻头 + 双层耳 ====================
    this.headPivot.position.set(0, 0.34, 0);

    // 自定义幼儿婴儿肥头部轮廓（下颊饱满、额头圆润）
    const headPts = [
      new THREE.Vector2(0.0, -0.27),
      new THREE.Vector2(0.16, -0.26),
      new THREE.Vector2(0.295, -0.18),
      new THREE.Vector2(0.342, -0.06),
      new THREE.Vector2(0.335, 0.06),
      new THREE.Vector2(0.298, 0.18),
      new THREE.Vector2(0.21, 0.275),
      new THREE.Vector2(0.095, 0.32),
      new THREE.Vector2(0.0, 0.328),
    ];
    const head = new THREE.Mesh(new THREE.LatheGeometry(headPts, 24), soft(SKIN, 2.0));
    head.scale.set(1.03, 1.0, 0.98);
    head.castShadow = true;
    head.receiveShadow = true;
    this.headPivot.add(head);

    // 立体可爱小圆鼻头（3/4 视角超有辨识度！）
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.038, 12, 10), soft(0xffd4ae, 1.0));
    nose.position.set(0, -0.025, 0.338);
    nose.scale.set(1.12, 0.88, 0.92);
    nose.castShadow = true;
    this.headPivot.add(nose);

    // 双层小耳朵（外耳 + 浅粉内耳窝）
    for (const sx of [-1, 1]) {
      const earGroup = new THREE.Group();
      earGroup.position.set(sx * 0.335, -0.02, -0.01);
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.072, 12, 10), soft(SKIN, 1.2));
      ear.scale.set(0.65, 1.02, 0.72);
      ear.castShadow = true;
      const innerEar = new THREE.Mesh(
        new THREE.SphereGeometry(0.042, 10, 8),
        soft(0xf7bfa5, 1.0),
      );
      innerEar.position.set(sx * 0.015, -0.005, 0.024);
      innerEar.scale.set(0.5, 0.85, 0.4);
      earGroup.add(ear, innerEar);
      this.headPivot.add(earGroup);
    }

    // ==================== 7. 层叠手工剪纸头发 + 卷曲纸带呆毛 ====================
    const hairMainMat = crisp(HAIR_MAIN);
    const hairLightMat = crisp(HAIR_LIGHT);

    // 头顶基底发冠
    const hairCap = new THREE.Mesh(
      new THREE.SphereGeometry(0.336, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.56),
      hairMainMat,
    );
    hairCap.position.set(0, 0.02, -0.028);
    hairCap.rotation.x = -0.26;
    hairCap.castShadow = true;
    this.headPivot.add(hairCap);

    // 后脑与两侧层叠手工剪纸发瓣（7 片带倒角厚度的纸剪发片，对称包覆后脑与两侧）
    const lockGeo = paperLockGeometry(0.145, 0.26);
    for (let i = 0; i < 7; i++) {
      const a = -Math.PI * 0.56 + (i / 6) * Math.PI * 1.12; // 左耳后 → 后脑正中 → 右耳后
      const lock = new THREE.Mesh(lockGeo, i % 2 === 0 ? hairMainMat : hairLightMat);
      const r = 0.315;
      const lx = Math.sin(a) * r;
      const lz = -Math.cos(a) * r - 0.01;
      lock.position.set(lx, 0.05 + (i % 2) * 0.025, lz);
      lock.rotation.order = 'YXZ';
      lock.rotation.set(-0.14, Math.atan2(lx, lz), 0);
      lock.castShadow = true;
      this.headPivot.add(lock);
    }

    // 额前 5 片手工纸剪刘海（中间主片 + 两侧弧形片 + 耳旁小鬓角）
    const bangGeo = paperLockGeometry(0.095, 0.19);
    const bangSpecs: [number, number, number, number, number, number, boolean][] = [
      [0, 0.245, 0.258, -0.35, 0, 0, false],
      [-0.125, 0.225, 0.232, -0.3, -0.35, 0.24, true],
      [0.125, 0.225, 0.232, -0.3, 0.35, -0.24, true],
      [-0.245, 0.145, 0.155, -0.15, -0.82, 0.38, false],
      [0.245, 0.145, 0.155, -0.15, 0.82, -0.38, false],
    ];
    for (const [bx, by, bz, rx, ry, rz, light] of bangSpecs) {
      const b = new THREE.Mesh(bangGeo, light ? hairLightMat : hairMainMat);
      b.position.set(bx, by, bz);
      b.rotation.set(rx, ry, rz);
      b.castShadow = true;
      this.headPivot.add(b);
    }

    // 招牌纸卷呆毛（真实弯卷扁纸带几何体 + 内侧奶油白纸底边，带弹簧物理！）
    this.curlPivot = new THREE.Group();
    this.curlPivot.position.set(0, 0.315, 0.01);

    const ribbonOuter = new THREE.Mesh(paperRibbonCurlGeometry(0.145, 0.052), hairMainMat);
    ribbonOuter.castShadow = true;
    const ribbonInner = new THREE.Mesh(paperRibbonCurlGeometry(0.132, 0.042), collarMat);
    ribbonInner.position.set(0.004, -0.004, 0.002);
    this.curlPivot.add(ribbonOuter, ribbonInner);
    this.headPivot.add(this.curlPivot);

    // ==================== 8. 512×512 弧面贴合油墨贴花脸 ====================
    this.faceCanvas = document.createElement('canvas');
    this.faceCanvas.width = this.faceCanvas.height = 512;
    this.faceTex = new THREE.CanvasTexture(this.faceCanvas);
    this.faceTex.colorSpace = THREE.SRGBColorSpace;
    const faceGeo = new THREE.SphereGeometry(
      0.344,
      20,
      16,
      -Math.PI * 0.29,
      Math.PI * 0.58,
      Math.PI * 0.27,
      Math.PI * 0.49,
    );
    faceGeo.rotateY(Math.PI / 2);
    const face = new THREE.Mesh(
      faceGeo,
      new THREE.MeshBasicMaterial({ map: this.faceTex, transparent: true, depthWrite: false }),
    );
    face.position.set(0, 0.005, 0.004);
    this.headPivot.add(face);
    this.drawFace('idle');

    this.bodyRoot.add(this.headPivot);
    this.group.add(this.bodyRoot);

    // ==================== 9. 羽化渐变贴纸阴影（挂场景根） ====================
    this.shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(1.18, 1.18),
      new THREE.MeshBasicMaterial({
        map: softShadowTexture(),
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
      }),
    );
    this.shadow.rotation.x = -Math.PI / 2;
  }

  setFace(kind: FaceKind, hold = 0) {
    this.faceKind = kind;
    this.drawFace(kind);
    if (hold > 0) this.happyT = hold;
  }

  squash(stretch: boolean) {
    this.sq = stretch ? 1.2 : 0.8;
    this.sqVel = 0;
    // 跳跃/落地也给呆毛一个可爱的弹性冲量
    this.curlVel += stretch ? -6.5 : 8.5;
  }

  /** 二段跳折翼展开扑扇触发 */
  flapWings() {
    this.wingBurstT = 0.52;
    this.wingFlapT = 0;
  }

  private drawFace(kind: FaceKind) {
    const g = this.faceCanvas.getContext('2d')!;
    g.clearRect(0, 0, 512, 512);

    // ---- 眉毛（让表情情绪层次提升一个量级）----
    const brow = (cx: number, side: -1 | 1) => {
      g.save();
      g.translate(cx, 146);
      g.strokeStyle = '#5c3720';
      g.lineWidth = 11;
      g.lineCap = 'round';
      g.beginPath();
      if (kind === 'hurt') {
        g.moveTo(-24 * side, -10);
        g.quadraticCurveTo(0, 0, 24 * side, 12);
      } else if (kind === 'aim') {
        g.moveTo(-26 * side, 6);
        g.quadraticCurveTo(0, -4, 24 * side, -12);
      } else if (kind === 'happy' || kind === 'star') {
        g.moveTo(-24, 4);
        g.quadraticCurveTo(0, -16, 24, 4);
      } else {
        g.moveTo(-22, 4);
        g.quadraticCurveTo(0, -8, 22, 4);
      }
      g.stroke();
      g.restore();
    };
    brow(164, -1);
    brow(348, 1);

    // ---- 大豆豆眼 + 暖棕虹膜反光 + 双高光点 ----
    const eye = (cx: number, mode: 'open' | 'blink' | 'happy' | 'hurt' | 'aim' | 'star') => {
      g.save();
      g.translate(cx, 222);
      if (mode === 'blink') {
        g.strokeStyle = '#2a1b12';
        g.lineWidth = 16;
        g.lineCap = 'round';
        g.beginPath();
        g.moveTo(-36, 4);
        g.quadraticCurveTo(0, 18, 36, 4);
        g.stroke();
      } else if (mode === 'happy') {
        g.strokeStyle = '#2a1b12';
        g.lineWidth = 17;
        g.lineCap = 'round';
        g.beginPath();
        g.arc(0, 22, 36, Math.PI * 1.15, Math.PI * 1.85);
        g.stroke();
      } else if (mode === 'hurt') {
        g.strokeStyle = '#2a1b12';
        g.lineWidth = 17;
        g.lineCap = 'round';
        for (const s of [-1, 1]) {
          g.beginPath();
          g.moveTo(-30 * s, -22);
          g.lineTo(24 * s, 0);
          g.lineTo(-30 * s, 22);
          g.stroke();
        }
      } else {
        // 温暖深墨棕椭圆底
        g.fillStyle = '#261810';
        g.beginPath();
        g.ellipse(0, 0, 35, 48, 0, 0, Math.PI * 2);
        g.fill();

        // 下缘柔暖琥珀反光月牙
        g.fillStyle = 'rgba(168, 102, 56, 0.55)';
        g.beginPath();
        g.ellipse(0, 22, 20, 14, 0, 0, Math.PI * 2);
        g.fill();

        if (mode === 'star') {
          g.fillStyle = '#fff7c2';
          this.miniStar(g, 0, -4, 24);
        } else {
          // 大高光 + 底部小反光点
          g.fillStyle = '#ffffff';
          g.beginPath();
          g.ellipse(12, -16, 13, 15, -0.2, 0, Math.PI * 2);
          g.fill();
          g.beginPath();
          g.arc(-11, 18, 6.5, 0, Math.PI * 2);
          g.fill();
        }
      }
      g.restore();
    };

    const leftMode = kind === 'blink' || kind === 'happy' || kind === 'hurt' || kind === 'star' ? kind : 'open';
    const rightMode = kind === 'aim' ? 'blink' : leftMode;
    eye(164, leftMode);
    eye(348, rightMode);

    // ---- 柔和桃粉水彩腮红 + 两条可爱手绘斜线 ----
    for (const cx of [100, 412]) {
      const grad = g.createRadialGradient(cx, 304, 4, cx, 304, 42);
      grad.addColorStop(0, 'rgba(248, 122, 142, 0.78)');
      grad.addColorStop(0.65, 'rgba(248, 122, 142, 0.32)');
      grad.addColorStop(1, 'rgba(248, 122, 142, 0)');
      g.fillStyle = grad;
      g.beginPath();
      g.arc(cx, 304, 42, 0, Math.PI * 2);
      g.fill();

      g.strokeStyle = 'rgba(232, 92, 118, 0.45)';
      g.lineWidth = 4.5;
      g.lineCap = 'round';
      for (const ox of [-10, 8]) {
        g.beginPath();
        g.moveTo(cx + ox - 5, 312);
        g.lineTo(cx + ox + 5, 296);
        g.stroke();
      }
    }

    // ---- 嘴巴（按情绪区分张嘴大笑 / 歪嘴瞄准 / 波浪委屈 / 温柔微笑）----
    g.strokeStyle = '#2a1b12';
    g.lineWidth = 13;
    g.lineCap = 'round';
    if (kind === 'happy' || kind === 'star') {
      // 张嘴 D 形开心笑 + 小红舌头
      g.fillStyle = '#c84b56';
      g.beginPath();
      g.arc(256, 336, 34, 0.08 * Math.PI, 0.92 * Math.PI);
      g.closePath();
      g.fill();
      g.stroke();

      g.fillStyle = '#f88fa0';
      g.beginPath();
      g.ellipse(256, 358, 18, 10, 0, 0, Math.PI * 2);
      g.fill();
    } else if (kind === 'hurt') {
      g.beginPath();
      g.moveTo(222, 366);
      g.quadraticCurveTo(239, 348, 256, 360);
      g.quadraticCurveTo(273, 372, 290, 354);
      g.stroke();
    } else if (kind === 'aim') {
      // 认真瞄准的小猫歪嘴
      g.beginPath();
      g.moveTo(232, 348);
      g.quadraticCurveTo(256, 358, 282, 340);
      g.stroke();
    } else {
      g.beginPath();
      g.arc(256, 332, 28, Math.PI * 0.16, Math.PI * 0.84);
      g.stroke();
    }
    this.faceTex.needsUpdate = true;
  }

  private miniStar(g: CanvasRenderingContext2D, cx: number, cy: number, r: number) {
    g.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = (Math.PI / 5) * i - Math.PI / 2;
      const rr = i % 2 === 0 ? r : r * 0.44;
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
    s: {
      vx: number;
      vy: number;
      onGround: boolean;
      facing: 1 | -1;
      hurtT: number;
      aiming: boolean;
      frozen: boolean;
      floating?: boolean;
      balls?: number;
    },
  ) {
    this.idleT += dt;
    const speed = Math.abs(s.vx);

    // 1. 背后小背袋的纸团库存同步显示
    if (s.balls !== undefined) {
      for (let i = 0; i < this.packRolls.length; i++) {
        this.packRolls[i].visible = i < s.balls;
      }
    }

    // 2. 平滑 3/4 立体转身（无负缩放，法线和阴影始终正确，立体感拉满）
    const targetYaw = s.facing * (speed > 0.3 || !s.onGround ? 0.5 : 0.28);
    this.yaw = damp(this.yaw, targetYaw, 14, dt);
    this.bodyRoot.rotation.y = this.yaw;

    // 3. 跑动 / 跳跃 / 待机四肢与头部律动
    if (s.onGround && speed > 0.4) {
      this.runPhase += speed * dt * 2.8;
      const amp = Math.min(1, speed / 4) * 0.9;
      const sw = Math.sin(this.runPhase);
      this.legL.rotation.x = damp(this.legL.rotation.x, sw * amp, 22, dt);
      this.legR.rotation.x = damp(this.legR.rotation.x, -sw * amp, 22, dt);
      this.armL.rotation.x = damp(this.armL.rotation.x, -sw * amp * 0.85, 22, dt);
      this.armR.rotation.x = damp(this.armR.rotation.x, sw * amp * 0.85, 22, dt);
      this.bodyRoot.position.y = Math.abs(sw) * 0.04;
      this.headPivot.rotation.z = damp(this.headPivot.rotation.z, sw * 0.06, 14, dt);
      this.packPivot.rotation.x = damp(this.packPivot.rotation.x, 0.08 + Math.abs(sw) * 0.06, 14, dt);
    } else if (!s.onGround) {
      this.legL.rotation.x = damp(this.legL.rotation.x, s.vy > 0 ? -0.55 : 0.38, 10, dt);
      this.legR.rotation.x = damp(this.legR.rotation.x, s.vy > 0 ? 0.32 : 0.55, 10, dt);
      this.armL.rotation.x = damp(this.armL.rotation.x, s.vy > 0 ? -2.05 : -0.65, 10, dt);
      this.armR.rotation.x = damp(this.armR.rotation.x, s.vy > 0 ? -2.05 : -0.65, 10, dt);
      this.bodyRoot.position.y = damp(this.bodyRoot.position.y, 0, 12, dt);
      this.headPivot.rotation.z = damp(this.headPivot.rotation.z, 0, 10, dt);
      this.packPivot.rotation.x = damp(this.packPivot.rotation.x, s.vy > 0 ? -0.1 : 0.16, 10, dt);
    } else {
      for (const l of [this.legL, this.legR]) l.rotation.x = damp(l.rotation.x, 0, 16, dt);
      for (const a of [this.armL, this.armR]) a.rotation.x = damp(a.rotation.x, 0, 16, dt);
      this.bodyRoot.position.y = Math.sin(this.idleT * 3.2) * 0.018;
      this.headPivot.rotation.z = damp(this.headPivot.rotation.z, Math.sin(this.idleT * 1.9) * 0.045, 10, dt);
      this.packPivot.rotation.x = damp(this.packPivot.rotation.x, 0, 12, dt);
    }

    // 4. 压扁弹回弹簧
    this.sqVel += (1 - this.sq) * 165 * dt;
    this.sqVel *= Math.exp(-14 * dt);
    this.sq += this.sqVel * dt;
    const inv = 1 / Math.sqrt(this.sq);
    this.bodyRoot.scale.set(inv, this.sq, inv);

    // 跑动前倾
    const idleSway = s.onGround && speed <= 0.4 ? Math.sin(this.idleT * 2.1) * 0.025 : 0;
    this.bodyRoot.rotation.z = damp(this.bodyRoot.rotation.z, -s.vx * 0.028 + idleSway, 10, dt);

    // 5. 纸卷呆毛二阶弹簧物理（真实弹跳感）
    let targetCurl = Math.sin(this.idleT * 3.4) * 0.07;
    let droop = 0;
    if (s.hurtT > 0) {
      droop = 1;
      targetCurl = -0.65;
    } else if (!s.onGround) {
      targetCurl = s.vy > 0 ? -0.42 : 0.28;
    } else if (speed > 0.8) {
      targetCurl = -0.35;
    }
    this.curlVel += (targetCurl - this.curlAngle) * 120 * dt;
    this.curlVel *= Math.exp(-9 * dt);
    this.curlAngle += this.curlVel * dt;
    this.curlPivot.rotation.x = this.curlAngle;
    this.curlPivot.scale.y = damp(this.curlPivot.scale.y, 1 - droop * 0.48, 10, dt);

    // 6. 二段跳 / 悬浮折纸小翅膀展开与扑扇
    if (this.wingBurstT > 0) this.wingBurstT -= dt;
    const wantWings = !s.onGround && (this.wingBurstT > 0 || !!s.floating);
    this.wingOpen = damp(this.wingOpen, wantWings ? 1 : 0, wantWings ? 22 : 12, dt);
    const showWings = this.wingOpen > 0.04;
    this.wingL.visible = showWings;
    this.wingR.visible = showWings;
    if (showWings) {
      this.wingFlapT += dt * (s.floating ? 24 : 18);
      const flap = Math.sin(this.wingFlapT) * 0.58;
      this.wingL.scale.setScalar(this.wingOpen);
      this.wingR.scale.setScalar(this.wingOpen);
      this.wingL.rotation.y = 0.25 + flap;
      this.wingR.rotation.y = -0.25 - flap;
      this.wingL.rotation.z = flap * 0.35;
      this.wingR.rotation.z = -flap * 0.35;
    }

    // 7. 表情状态机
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
        this.blinkT = 2.2 + Math.random() * 2.4;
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
    this.shadow.position.set(x, topY + 0.03, 0.08);
    const mat = this.shadow.material as THREE.MeshBasicMaterial;
    mat.opacity = 0.72 * alpha;
    const k = 0.72 + 0.3 * alpha;
    this.shadow.scale.set(k, k, k);
  }
}

/** 纸剪发片几何体（带柔和倒角厚度的水滴形剪纸发束） */
function paperLockGeometry(w: number, h: number): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.quadraticCurveTo(w * 0.7, -h * 0.2, w * 0.45, -h * 0.72);
  shape.quadraticCurveTo(w * 0.18, -h * 0.96, 0, -h);
  shape.quadraticCurveTo(-w * 0.18, -h * 0.96, -w * 0.45, -h * 0.72);
  shape.quadraticCurveTo(-w * 0.7, -h * 0.2, 0, 0);
  return new THREE.ExtrudeGeometry(shape, {
    depth: 0.022,
    bevelEnabled: true,
    bevelThickness: 0.006,
    bevelSize: 0.005,
    bevelSegments: 2,
  });
}

/** 真实卷曲纸带呆毛几何体（扁平弯卷的纸条，带一点宽度与厚度） */
function paperRibbonCurlGeometry(radius: number, width: number): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  const segs = 22;
  const startA = -Math.PI * 0.55;
  const endA = Math.PI * 1.15;
  const thick = 0.018;
  // 外弧
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const a = startA + (endA - startA) * t;
    const r = radius * (1 - t * 0.32);
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r + radius * 0.92;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  // 内弧回程
  for (let i = segs; i >= 0; i--) {
    const t = i / segs;
    const a = startA + (endA - startA) * t;
    const r = radius * (1 - t * 0.32) - thick;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r + radius * 0.92;
    shape.lineTo(x, y);
  }
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: width,
    bevelEnabled: true,
    bevelThickness: 0.004,
    bevelSize: 0.003,
    bevelSegments: 1,
  });
  geo.translate(0, 0, -width / 2);
  // 旋转让纸带面向侧面展开，3/4 视角下最舒展灵动
  geo.rotateY(Math.PI / 2);
  return geo;
}

/** 围兜上的手缝红线小折纸星刺绣贴图 */
let bibTex: THREE.CanvasTexture | null = null;
function bibEmblemTexture(): THREE.CanvasTexture {
  if (bibTex) return bibTex;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  g.clearRect(0, 0, 128, 128);
  g.fillStyle = '#e5434b';
  g.strokeStyle = '#c42e38';
  g.lineWidth = 4;
  g.setLineDash([7, 4]);
  g.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = (Math.PI / 5) * i - Math.PI / 2;
    const r = i % 2 === 0 ? 40 : 18;
    const x = 64 + Math.cos(a) * r;
    const y = 66 + Math.sin(a) * r;
    if (i === 0) g.moveTo(x, y);
    else g.lineTo(x, y);
  }
  g.closePath();
  g.fill();
  g.stroke();
  bibTex = new THREE.CanvasTexture(c);
  bibTex.colorSpace = THREE.SRGBColorSpace;
  return bibTex;
}
