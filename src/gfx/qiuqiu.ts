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

const SKIN = 0xffe4c4;
const SHIRT_RED = 0xe84d46;
const SHORTS_BLUE = 0x3a7bc8;
const HAIR_DARK = 0x5c3720;
const HAIR_WARM = 0x76472a;
const SOCK_WHITE = 0xfffdf7;
const SNEAKER_RED = 0xd93d38;

/**
 * 球球（Qiuqiu）—— 任天堂风格幼年人类纸男孩（1:1 幼年比例）：
 * 严格遵循 03 文档与 IP 红线（无帽、无背带、无字母标）：
 * - 清晰的人类小男孩轮廓：清爽短碎纸剪刘海（绝不遮耳、绝不垂耳）+ 清晰人类双耳 + 极柔和同肤色小鼻尖
 * - 明亮人类幼童大眼（清澈眼白 + 宝石蓝虹膜 + 亮黑瞳孔 + 双高光点）+ 生动眉毛 + 6 种表情
 * - 高辨识度经典暖色撞色穿搭：珊瑚红毛毡短袖衫 + 白色折纸翻领 + 胸前金色折纸星徽章 + 丹宁蓝毛毡短裤 + 白色短袜 + 红白手工运动鞋
 * - 背后牛皮瓦楞纸折纸小背袋（实时显示 0~4 卷彩纸团库存）+ 二段跳/悬浮展开扑扇的白色折纸小翅膀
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
  private yaw = 0.42;
  private curlAngle = 0;
  private curlVel = 0;
  private wingOpen = 0;
  private wingBurstT = 0;
  private wingFlapT = 0;

  constructor() {
    const soft = (color: number, rep = 2.4) => feltMaterial(color, { repeatX: rep, repeatY: rep });
    const crisp = (color: number) => paperMaterial(color);
    const whiteCrisp = crisp(SOCK_WHITE);

    // ==================== 1. 短腿 + 蓝短裤腿 + 白袜 + 红白手工小运动鞋 ====================
    const mkLeg = (x: number) => {
      const pivot = new THREE.Group();
      pivot.position.set(x, -0.15, 0);

      // 丹宁蓝毛毡短裤腿
      const shortsLeg = new THREE.Mesh(
        new THREE.CylinderGeometry(0.078, 0.072, 0.095, 12),
        soft(SHORTS_BLUE, 1.5),
      );
      shortsLeg.position.y = -0.045;
      shortsLeg.castShadow = true;
      pivot.add(shortsLeg);

      // 白色短袜露边
      const sock = new THREE.Mesh(
        new THREE.CylinderGeometry(0.056, 0.054, 0.075, 12),
        whiteCrisp,
      );
      sock.position.y = -0.125;
      sock.castShadow = true;
      pivot.add(sock);

      // 红白手工毛毡小运动鞋
      const shoe = new THREE.Group();
      shoe.position.set(0, -0.215, 0.036);

      // 白色厚底
      const sole = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.062, 0.092, 6, 10),
        whiteCrisp,
      );
      sole.rotation.x = Math.PI / 2;
      sole.scale.set(1.06, 1.05, 0.48);
      sole.position.y = -0.032;
      sole.castShadow = true;
      shoe.add(sole);

      // 红色毛毡鞋面
      const upper = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.058, 0.078, 6, 10),
        soft(SNEAKER_RED, 1.5),
      );
      upper.rotation.x = Math.PI / 2;
      upper.scale.set(1.0, 1.0, 0.86);
      upper.position.y = 0.004;
      upper.castShadow = true;
      shoe.add(upper);

      // 白色圆头鞋尖（运动鞋经典识别点）
      const toeCap = new THREE.Mesh(
        new THREE.SphereGeometry(0.054, 10, 8),
        whiteCrisp,
      );
      toeCap.position.set(0, -0.008, 0.052);
      toeCap.scale.set(1.02, 0.72, 0.75);
      shoe.add(toeCap);

      // 两条白色交叉鞋带
      for (const oz of [-0.005, 0.022]) {
        const lace = new THREE.Mesh(new THREE.BoxGeometry(0.078, 0.015, 0.016), whiteCrisp);
        lace.position.set(0, 0.044, oz);
        shoe.add(lace);
      }

      pivot.add(shoe);
      this.bodyRoot.add(pivot);
      return pivot;
    };
    this.legL = mkLeg(-0.11);
    this.legR = mkLeg(0.11);

    // ==================== 2. 撞色上衣 + 蓝短裤 + 折纸翻领 + 金星胸针 ====================
    // 上半身：珊瑚红软绒毛毡小圆衫
    const shirtPts = [
      new THREE.Vector2(0.0, -0.04),
      new THREE.Vector2(0.225, -0.04),
      new THREE.Vector2(0.22, 0.05),
      new THREE.Vector2(0.175, 0.135),
      new THREE.Vector2(0.115, 0.172),
      new THREE.Vector2(0.0, 0.178),
    ];
    const shirt = new THREE.Mesh(new THREE.LatheGeometry(shirtPts, 20), soft(SHIRT_RED, 2.2));
    shirt.position.y = 0.0;
    shirt.castShadow = true;
    shirt.receiveShadow = true;
    this.bodyRoot.add(shirt);

    // 下半身：丹宁蓝毛毡小短裤（圆润收腰）
    const shortsPts = [
      new THREE.Vector2(0.0, -0.215),
      new THREE.Vector2(0.155, -0.205),
      new THREE.Vector2(0.232, -0.135),
      new THREE.Vector2(0.236, -0.035),
      new THREE.Vector2(0.0, -0.03),
    ];
    const shorts = new THREE.Mesh(new THREE.LatheGeometry(shortsPts, 20), soft(SHORTS_BLUE, 2.0));
    shorts.position.y = 0.0;
    shorts.castShadow = true;
    shorts.receiveShadow = true;
    this.bodyRoot.add(shorts);

    // 白色腰线压边条（红蓝撞色清爽分隔）
    const hem = new THREE.Mesh(
      new THREE.TorusGeometry(0.228, 0.014, 8, 22),
      whiteCrisp,
    );
    hem.rotation.x = Math.PI / 2;
    hem.position.y = -0.035;
    this.bodyRoot.add(hem);

    // 白色折纸双片小翻领（清爽少年感，无背带/无字母）
    for (const side of [-1, 1]) {
      const collarShape = new THREE.Shape();
      collarShape.moveTo(0, 0);
      collarShape.lineTo(side * 0.125, -0.02);
      collarShape.lineTo(side * 0.085, -0.095);
      collarShape.lineTo(side * 0.015, -0.045);
      collarShape.closePath();
      const collarLeaf = new THREE.Mesh(
        new THREE.ExtrudeGeometry(collarShape, { depth: 0.018, bevelEnabled: true, bevelThickness: 0.005, bevelSize: 0.004 }),
        whiteCrisp,
      );
      collarLeaf.position.set(0, 0.165, 0.125);
      collarLeaf.rotation.set(-0.22, side * 0.25, 0);
      collarLeaf.castShadow = true;
      this.bodyRoot.add(collarLeaf);
    }

    // 胸前迷你光泽金黄折纸小星扣（纯原创标志，无任何字母）
    const starPin = new THREE.Mesh(
      miniStarGeometry(0.056, 0.025),
      shinyMaterial(0xffd24a),
    );
    starPin.position.set(0.07, 0.055, 0.212);
    starPin.rotation.y = 0.28;
    this.bodyRoot.add(starPin);

    // ==================== 3. 背后牛皮瓦楞纸折纸小背袋 + 实时纸团库存 ====================
    this.packPivot = new THREE.Group();
    this.packPivot.position.set(0, 0.015, -0.195);

    const packBody = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.22, 0.12),
      new THREE.MeshStandardMaterial({
        color: 0xdca96e,
        map: corrugatedTexture(),
        roughness: 0.9,
      }),
    );
    packBody.castShadow = true;
    packBody.receiveShadow = true;
    this.packPivot.add(packBody);

    const flapShape = new THREE.Shape();
    flapShape.moveTo(-0.125, 0.055);
    flapShape.lineTo(0.125, 0.055);
    flapShape.lineTo(0, -0.075);
    flapShape.closePath();
    const flap = new THREE.Mesh(
      new THREE.ExtrudeGeometry(flapShape, { depth: 0.018, bevelEnabled: true, bevelThickness: 0.005, bevelSize: 0.004 }),
      crisp(0xebbf85),
    );
    flap.position.set(0, 0.055, -0.068);
    flap.rotation.y = Math.PI;
    flap.castShadow = true;
    this.packPivot.add(flap);

    const toggle = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.02, 10), woodStickMaterial(0x9a6536));
    toggle.rotation.x = Math.PI / 2;
    toggle.position.set(0, 0.0, -0.082);
    this.packPivot.add(toggle);

    const packTape = new THREE.Mesh(
      new THREE.PlaneGeometry(0.1, 0.038),
      washiTapeMaterial('#ffe4e8', 'rgba(229,67,75,0.28)'),
    );
    packTape.position.set(0.078, -0.068, -0.064);
    packTape.rotation.y = Math.PI;
    packTape.rotation.z = 0.45;
    this.packPivot.add(packTape);

    const rollCols = [0xfff8e6, 0xf5a2be, 0xffd55a, 0x8ad680];
    for (let i = 0; i < 4; i++) {
      const roll = new THREE.Mesh(
        new THREE.CylinderGeometry(0.026, 0.026, 0.13, 10),
        crisp(rollCols[i]),
      );
      roll.position.set(-0.068 + i * 0.045, 0.125, (i % 2 === 0 ? 1 : -1) * 0.014);
      roll.rotation.z = (i - 1.5) * 0.14;
      roll.castShadow = true;
      this.packPivot.add(roll);
      this.packRolls.push(roll);
    }
    this.bodyRoot.add(this.packPivot);

    // ==================== 4. 二段跳 / 悬浮白色折纸小翅膀 ====================
    const makeWing = (side: -1 | 1) => {
      const pivot = new THREE.Group();
      pivot.position.set(side * 0.13, 0.08, -0.19);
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
        whiteCrisp,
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

    // ==================== 5. 红色短袖 + 白袖边 + 人类小圆手 ====================
    const mkArm = (x: number) => {
      const pivot = new THREE.Group();
      pivot.position.set(x, 0.11, 0.01);
      // 红短袖
      const sleeve = new THREE.Mesh(new THREE.CapsuleGeometry(0.056, 0.06, 6, 10), soft(SHIRT_RED, 1.5));
      sleeve.position.y = -0.045;
      sleeve.castShadow = true;
      // 白袖口
      const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.053, 0.014, 8, 12), whiteCrisp);
      cuff.rotation.x = Math.PI / 2;
      cuff.position.y = -0.095;
      // 肤色小臂 + 圆手
      const forearm = new THREE.Mesh(new THREE.CapsuleGeometry(0.044, 0.05, 6, 10), soft(SKIN, 1.2));
      forearm.position.y = -0.14;
      forearm.castShadow = true;
      const hand = new THREE.Mesh(new THREE.SphereGeometry(0.064, 12, 10), soft(SKIN, 1.2));
      hand.position.y = -0.195;
      hand.castShadow = true;
      const thumb = new THREE.Mesh(new THREE.SphereGeometry(0.026, 8, 6), soft(SKIN, 1.0));
      thumb.position.set(x < 0 ? 0.048 : -0.048, 0.012, 0.036);
      hand.add(thumb);

      pivot.add(sleeve, cuff, forearm, hand);
      pivot.rotation.z = x < 0 ? 0.32 : -0.32;
      this.bodyRoot.add(pivot);
      return pivot;
    };
    this.armL = mkArm(-0.235);
    this.armR = mkArm(0.235);

    // ==================== 6. 清爽幼年人类圆头 + 清晰双耳 + 极柔和同肤色小鼻头 ====================
    this.headPivot.position.set(0, 0.355, 0);

    // 清晰幼年人类头型（饱满圆润小脸蛋 + 光滑下巴）
    const headPts = [
      new THREE.Vector2(0.0, -0.255),
      new THREE.Vector2(0.155, -0.245),
      new THREE.Vector2(0.285, -0.165),
      new THREE.Vector2(0.328, -0.045),
      new THREE.Vector2(0.326, 0.075),
      new THREE.Vector2(0.292, 0.19),
      new THREE.Vector2(0.205, 0.278),
      new THREE.Vector2(0.092, 0.318),
      new THREE.Vector2(0.0, 0.325),
    ];
    const head = new THREE.Mesh(new THREE.LatheGeometry(headPts, 24), soft(SKIN, 2.0));
    head.scale.set(1.02, 1.0, 0.96);
    head.castShadow = true;
    head.receiveShadow = true;
    this.headPivot.add(head);

    // 同肤色迷你小鼻尖（不再用深棕色大圆球，彻底杜绝“小狗鼻子”感）
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.024, 10, 8), soft(SKIN, 1.0));
    nose.position.set(0, -0.025, 0.316);
    nose.scale.set(1.05, 0.85, 0.72);
    this.headPivot.add(nose);

    // 清晰露出的人类小耳朵（不被头发遮挡）
    for (const sx of [-1, 1]) {
      const earGroup = new THREE.Group();
      earGroup.position.set(sx * 0.324, -0.015, -0.015);
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.068, 12, 10), soft(SKIN, 1.2));
      ear.scale.set(0.55, 1.02, 0.72);
      ear.castShadow = true;
      const innerEar = new THREE.Mesh(
        new THREE.SphereGeometry(0.038, 10, 8),
        soft(0xf7c2a8, 1.0),
      );
      innerEar.position.set(sx * 0.012, -0.004, 0.022);
      innerEar.scale.set(0.45, 0.82, 0.4);
      earGroup.add(ear, innerEar);
      this.headPivot.add(earGroup);
    }

    // ==================== 7. 清爽利落的人类小男孩剪纸短发（彻底告别垂耳小狗轮廓！） ====================
    const hairMainMat = crisp(HAIR_DARK);
    const hairWarmMat = crisp(HAIR_WARM);

    // 贴合头顶与后脑的短发壳（严格收在耳朵上方，干净利落！）
    const hairCap = new THREE.Mesh(
      new THREE.SphereGeometry(0.338, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.48),
      hairMainMat,
    );
    hairCap.position.set(0, 0.022, -0.024);
    hairCap.rotation.x = -0.32;
    hairCap.castShadow = true;
    this.headPivot.add(hairCap);

    // 后脑贴头短发弧片（收紧在后脑勺，绝不向两侧耷拉）
    const backTrim = new THREE.Mesh(
      new THREE.SphereGeometry(0.332, 18, 12, Math.PI * 0.25, Math.PI * 0.5, Math.PI * 0.42, Math.PI * 0.36),
      hairMainMat,
    );
    backTrim.rotation.y = Math.PI;
    backTrim.position.set(0, 0.01, -0.018);
    backTrim.castShadow = true;
    this.headPivot.add(backTrim);

    // 额前 5 片朝气蓬勃的少年碎剪纸刘海（短、翘、有折纸棱角，像马里奥/动漫元气小男孩）
    const bangSpecs: [number, number, number, number, number, number, number, boolean][] = [
      // [x, y, z, rx, ry, rz, scale, warm]
      [0.0, 0.24, 0.268, -0.58, 0.0, 0.04, 1.05, false],
      [-0.105, 0.228, 0.246, -0.52, -0.26, 0.22, 0.92, true],
      [0.105, 0.228, 0.246, -0.52, 0.26, -0.22, 0.92, true],
      [-0.205, 0.195, 0.192, -0.45, -0.55, 0.38, 0.78, false],
      [0.205, 0.195, 0.192, -0.45, 0.55, -0.38, 0.78, false],
    ];
    const spikeGeo = boyBangGeometry(0.082, 0.145);
    for (const [bx, by, bz, rx, ry, rz, sc, warm] of bangSpecs) {
      const b = new THREE.Mesh(spikeGeo, warm ? hairWarmMat : hairMainMat);
      b.position.set(bx, by, bz);
      b.rotation.set(rx, ry, rz);
      b.scale.setScalar(sc);
      b.castShadow = true;
      this.headPivot.add(b);
    }

    // 头顶微翘的两缕元气剪纸小碎发 + 标志性卷曲纸带呆毛
    this.curlPivot = new THREE.Group();
    this.curlPivot.position.set(0, 0.322, 0.02);

    const ribbonOuter = new THREE.Mesh(paperRibbonCurlGeometry(0.13, 0.044), hairMainMat);
    ribbonOuter.castShadow = true;
    const ribbonInner = new THREE.Mesh(paperRibbonCurlGeometry(0.118, 0.036), whiteCrisp);
    ribbonInner.position.set(0.004, -0.004, 0.002);
    this.curlPivot.add(ribbonOuter, ribbonInner);
    this.headPivot.add(this.curlPivot);

    // ==================== 8. 512×512 任天堂人类幼童大眼表情贴花 ====================
    this.faceCanvas = document.createElement('canvas');
    this.faceCanvas.width = this.faceCanvas.height = 512;
    this.faceTex = new THREE.CanvasTexture(this.faceCanvas);
    this.faceTex.colorSpace = THREE.SRGBColorSpace;
    const faceGeo = new THREE.SphereGeometry(
      0.334,
      20,
      16,
      -Math.PI * 0.28,
      Math.PI * 0.56,
      Math.PI * 0.28,
      Math.PI * 0.48,
    );
    faceGeo.rotateY(Math.PI / 2);
    const face = new THREE.Mesh(
      faceGeo,
      new THREE.MeshBasicMaterial({ map: this.faceTex, transparent: true, depthWrite: false }),
    );
    face.position.set(0, 0.004, 0.004);
    this.headPivot.add(face);
    this.drawFace('idle');

    this.bodyRoot.add(this.headPivot);
    // 角色使用下方专属清晰贴纸阴影，关闭角色网格自身的实时阴影投射，彻底避免跳跃时双重阴影叠加抖动
    this.bodyRoot.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) obj.castShadow = false;
    });
    this.group.add(this.bodyRoot);

    // ==================== 9. 羽化渐变贴纸阴影（带多边形偏移防 Z-fighting 闪烁） ====================
    this.shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(1.16, 1.16),
      new THREE.MeshBasicMaterial({
        map: softShadowTexture(),
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      }),
    );
    this.shadow.rotation.x = -Math.PI / 2;
    this.shadow.renderOrder = 5;
  }

  setFace(kind: FaceKind, hold = 0) {
    this.faceKind = kind;
    this.drawFace(kind);
    if (hold > 0) this.happyT = hold;
  }

  squash(stretch: boolean) {
    this.sq = stretch ? 1.2 : 0.8;
    this.sqVel = 0;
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

    // ---- 元气眉毛 ----
    const brow = (cx: number, side: -1 | 1) => {
      g.save();
      g.translate(cx, 138);
      g.strokeStyle = '#52301b';
      g.lineWidth = 12;
      g.lineCap = 'round';
      g.beginPath();
      if (kind === 'hurt') {
        g.moveTo(-24 * side, -10);
        g.quadraticCurveTo(0, 0, 24 * side, 12);
      } else if (kind === 'aim') {
        g.moveTo(-28 * side, 6);
        g.quadraticCurveTo(0, -4, 26 * side, -14);
      } else if (kind === 'happy' || kind === 'star') {
        g.moveTo(-26, 4);
        g.quadraticCurveTo(0, -18, 26, 4);
      } else {
        g.moveTo(-24, 4);
        g.quadraticCurveTo(0, -10, 24, 4);
      }
      g.stroke();
      g.restore();
    };
    brow(172, -1);
    brow(340, 1);

    // ---- 任天堂幼年马里奥式人类大眼（清晰眼白 + 宝石蓝虹膜 + 黑瞳 + 双高光）----
    const eye = (cx: number, mode: 'open' | 'blink' | 'happy' | 'hurt' | 'aim' | 'star') => {
      g.save();
      g.translate(cx, 224);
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
        // 1. 清澈白色眼白 + 细深棕描边（人类眼睛核心辨识特征！）
        g.fillStyle = '#ffffff';
        g.strokeStyle = '#2a1b12';
        g.lineWidth = 5;
        g.beginPath();
        g.ellipse(0, 0, 38, 52, 0, 0, Math.PI * 2);
        g.fill();
        g.stroke();

        // 2. 亮宝石蓝虹膜
        const irisGrad = g.createLinearGradient(0, -34, 0, 40);
        irisGrad.addColorStop(0, '#1e5cb3');
        irisGrad.addColorStop(0.55, '#3b92f0');
        irisGrad.addColorStop(1, '#7fd2ff');
        g.fillStyle = irisGrad;
        g.beginPath();
        g.ellipse(0, 4, 28, 40, 0, 0, Math.PI * 2);
        g.fill();

        // 3. 深邃黑瞳孔
        g.fillStyle = '#18141c';
        g.beginPath();
        g.ellipse(0, 4, 17, 26, 0, 0, Math.PI * 2);
        g.fill();

        if (mode === 'star') {
          g.fillStyle = '#fff9c4';
          this.miniStar(g, 0, -2, 22);
        } else {
          // 4. 大白高光 + 下方小反光点
          g.fillStyle = '#ffffff';
          g.beginPath();
          g.ellipse(11, -16, 12, 14, -0.2, 0, Math.PI * 2);
          g.fill();
          g.beginPath();
          g.arc(-9, 18, 6, 0, Math.PI * 2);
          g.fill();
        }
      }
      g.restore();
    };

    const leftMode = kind === 'blink' || kind === 'happy' || kind === 'hurt' || kind === 'star' ? kind : 'open';
    const rightMode = kind === 'aim' ? 'blink' : leftMode;
    eye(172, leftMode);
    eye(340, rightMode);

    // ---- 柔和粉桃腮红 ----
    for (const cx of [104, 408]) {
      const grad = g.createRadialGradient(cx, 304, 4, cx, 304, 38);
      grad.addColorStop(0, 'rgba(248, 126, 142, 0.7)');
      grad.addColorStop(0.65, 'rgba(248, 126, 142, 0.25)');
      grad.addColorStop(1, 'rgba(248, 126, 142, 0)');
      g.fillStyle = grad;
      g.beginPath();
      g.arc(cx, 304, 38, 0, Math.PI * 2);
      g.fill();
    }

    // ---- 生动小嘴 ----
    g.strokeStyle = '#2a1b12';
    g.lineWidth = 12;
    g.lineCap = 'round';
    if (kind === 'happy' || kind === 'star') {
      g.fillStyle = '#cc4852';
      g.beginPath();
      g.arc(256, 342, 34, 0.08 * Math.PI, 0.92 * Math.PI);
      g.closePath();
      g.fill();
      g.stroke();

      g.fillStyle = '#f88fa0';
      g.beginPath();
      g.ellipse(256, 364, 18, 10, 0, 0, Math.PI * 2);
      g.fill();
    } else if (kind === 'hurt') {
      g.beginPath();
      g.moveTo(222, 370);
      g.quadraticCurveTo(239, 352, 256, 364);
      g.quadraticCurveTo(273, 376, 290, 358);
      g.stroke();
    } else if (kind === 'aim') {
      g.beginPath();
      g.moveTo(232, 354);
      g.quadraticCurveTo(256, 364, 282, 346);
      g.stroke();
    } else {
      g.beginPath();
      g.arc(256, 338, 28, Math.PI * 0.15, Math.PI * 0.85);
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

    // 1. 背后小背袋纸团库存实时同步
    if (s.balls !== undefined) {
      for (let i = 0; i < this.packRolls.length; i++) {
        this.packRolls[i].visible = i < s.balls;
      }
    }

    // 2. 平滑 3/4 立体转身
    const targetYaw = s.facing * (speed > 0.3 || !s.onGround ? 0.48 : 0.25);
    this.yaw = damp(this.yaw, targetYaw, 14, dt);
    this.bodyRoot.rotation.y = this.yaw;

    // 3. 跑动 / 跳跃 / 待机动作
    if (s.onGround && speed > 0.4) {
      this.runPhase += speed * dt * 2.8;
      const amp = Math.min(1, speed / 4) * 0.9;
      const sw = Math.sin(this.runPhase);
      this.legL.rotation.x = damp(this.legL.rotation.x, sw * amp, 22, dt);
      this.legR.rotation.x = damp(this.legR.rotation.x, -sw * amp, 22, dt);
      this.armL.rotation.x = damp(this.armL.rotation.x, -sw * amp * 0.85, 22, dt);
      this.armR.rotation.x = damp(this.armR.rotation.x, sw * amp * 0.85, 22, dt);
      this.bodyRoot.position.y = Math.abs(sw) * 0.04;
      this.headPivot.rotation.z = damp(this.headPivot.rotation.z, sw * 0.055, 14, dt);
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
      this.headPivot.rotation.z = damp(this.headPivot.rotation.z, Math.sin(this.idleT * 1.9) * 0.04, 10, dt);
      this.packPivot.rotation.x = damp(this.packPivot.rotation.x, 0, 12, dt);
    }

    // 4. 压扁弹回弹簧
    this.sqVel += (1 - this.sq) * 165 * dt;
    this.sqVel *= Math.exp(-14 * dt);
    this.sq += this.sqVel * dt;
    const inv = 1 / Math.sqrt(this.sq);
    this.bodyRoot.scale.set(inv, this.sq, inv);

    const idleSway = s.onGround && speed <= 0.4 ? Math.sin(this.idleT * 2.1) * 0.024 : 0;
    this.bodyRoot.rotation.z = damp(this.bodyRoot.rotation.z, -s.vx * 0.028 + idleSway, 10, dt);

    // 5. 纸卷呆毛弹簧物理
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

    // 6. 二段跳 / 悬浮折纸翅膀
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
    // 草皮顶面位于 topY + 0.03，抬高到 topY + 0.055 彻底消除共面深度冲突（Z-fighting）
    this.shadow.position.set(x, topY + 0.055, 0.08);
    const mat = this.shadow.material as THREE.MeshBasicMaterial;
    mat.opacity = 0.72 * alpha;
    const k = 0.72 + 0.3 * alpha;
    this.shadow.scale.set(k, k, k);
  }
}

/** 少年元气碎剪纸刘海（短尖清爽三角折纸片） */
function boyBangGeometry(w: number, h: number): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-w * 0.55, 0);
  shape.lineTo(w * 0.55, 0);
  shape.quadraticCurveTo(w * 0.35, -h * 0.58, 0, -h);
  shape.quadraticCurveTo(-w * 0.35, -h * 0.58, -w * 0.55, 0);
  shape.closePath();
  return new THREE.ExtrudeGeometry(shape, {
    depth: 0.02,
    bevelEnabled: true,
    bevelThickness: 0.005,
    bevelSize: 0.004,
    bevelSegments: 2,
  });
}

/** 胸前迷你五角折纸星徽章 */
function miniStarGeometry(R: number, r: number): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = (Math.PI / 5) * i - Math.PI / 2;
    const rr = i % 2 === 0 ? R : r;
    const x = Math.cos(a) * rr;
    const y = Math.sin(a) * rr;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.014,
    bevelEnabled: true,
    bevelThickness: 0.006,
    bevelSize: 0.004,
    bevelSegments: 1,
  });
  geo.center();
  return geo;
}

/** 真实卷曲纸带呆毛几何体 */
function paperRibbonCurlGeometry(radius: number, width: number): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  const segs = 22;
  const startA = -Math.PI * 0.55;
  const endA = Math.PI * 1.15;
  const thick = 0.016;
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const a = startA + (endA - startA) * t;
    const r = radius * (1 - t * 0.32);
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r + radius * 0.92;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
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
  geo.rotateY(Math.PI / 2);
  return geo;
}
