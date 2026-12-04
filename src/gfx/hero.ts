import * as THREE from 'three';
import { addFoldEdges, addInkOutline, getInkShadowTexture, inkToonMaterial } from './inkMaterials';

export type HeroExpr = 'idle' | 'run' | 'blink' | 'happy' | 'glide' | 'hurt' | 'win';

export interface HeroAnimState {
  dt: number;
  speed: number;
  maxSpeed: number;
  vy: number;
  grounded: boolean;
  gliding: boolean;
  rolling: boolean;
  groundPounding: boolean;
  hurtTimer: number;
  invulnTimer: number;
  hasFeather: boolean;
  victory: boolean;
  facingYaw: number;
  turnDelta: number;
}

const INK = 0x2a2322; // 暖墨棕描边（比死黑柔和高级，贴近动森绘本感）
const HAIR = 0x3b2c27; // 温暖浓茶墨发色
const SKIN = 0xffe2c6; // 暖奶油童颜肤色
const NOSE_CORAL = 0xef9b7e; // 动森标志性粉桃小三角鼻！
const PAPER_IVORY = 0xfdf8ee;
const TUNIC_TEAL = 0x4b998b; // 清新青绿宣纸针织衫
const VERMILION = 0xe2473c; // 朱砂折纸红
const GOLD = 0xf5c03c;
const SHORTS_NAVY = 0x344354;

/** 为上衣生成干净可爱的动森风“宣纸折纸鹤纹章 + 白色折纸翻领”贴图 */
let shirtTexCache: THREE.CanvasTexture | null = null;
function getVillagerShirtTexture(): THREE.CanvasTexture {
  if (shirtTexCache) return shirtTexCache;
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  // 1. 清新青绿底色 + 极细腻宣纸竖纹
  ctx.fillStyle = '#4b998b';
  ctx.fillRect(0, 0, 512, 256);
  ctx.fillStyle = 'rgba(255, 252, 240, 0.06)';
  for (let x = 0; x < 512; x += 8) {
    ctx.fillRect(x, 0, 3, 256);
  }

  // 2. 下摆干净暖白双条纹（经典动森毛衣/童装滚边！）
  ctx.fillStyle = '#fdf8ee';
  ctx.fillRect(0, 214, 512, 16);
  ctx.fillStyle = '#e2473c';
  ctx.fillRect(0, 234, 512, 10);

  // 3. 胸口正中（LatheGeometry UV u=0 或 u=0.5 视旋转而定，这里把正胸放在 u=0.5 -> x=256）
  // 白色大圆角水手/折纸领口
  ctx.fillStyle = '#fdf8ee';
  ctx.beginPath();
  ctx.moveTo(190, 0);
  ctx.quadraticCurveTo(256, 78, 322, 0);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#2a2322';
  ctx.lineWidth = 4;
  ctx.stroke();

  // 胸前朱砂红简约折纸鹤/菱星印花徽章（一眼干净可爱！）
  const cx = 256;
  const cy = 132;
  ctx.fillStyle = '#fdf8ee';
  ctx.beginPath();
  ctx.arc(cx, cy, 42, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#e2473c';
  ctx.beginPath();
  ctx.moveTo(cx, cy - 28);
  ctx.lineTo(cx + 26, cy + 4);
  ctx.lineTo(cx, cy + 26);
  ctx.lineTo(cx - 26, cy + 4);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#f5c03c';
  ctx.beginPath();
  ctx.moveTo(cx, cy - 12);
  ctx.lineTo(cx + 12, cy + 2);
  ctx.lineTo(cx, cy + 12);
  ctx.lineTo(cx - 12, cy + 2);
  ctx.closePath();
  ctx.fill();

  shirtTexCache = new THREE.CanvasTexture(c);
  shirtTexCache.colorSpace = THREE.SRGBColorSpace;
  return shirtTexCache;
}

/**
 * 球球（Qiuqiu）v3 —— 《集合啦！动物森友会》萌系村民比例 × 水墨折纸小童
 * 核心造型法则（极简、圆润、高辨识、零杂乱）：
 * - 1:1.08 动森软糯大头身比 + 标志性粉桃色圆润小三角鼻（动森灵魂！）
 * - 极简通透动森表情：低眼位亮黑半月/豆豆大眼 + 单一大白高光 + 圆润腮红 + 活泼元气微表情
 * - 一体成型顺滑蓬松短发（齐耳圆润波波头 + 俏皮弧形刘海 + 呆毛）
 * - 头顶轻巧斜戴一顶迷你朱砂折纸纸船小帽（保留全部动森发型萌感，又一眼点题折纸！）
 * - 极简干净的青绿折纸印花小毛衣 + 柔白短袜 + 红白帆布小圆鞋 + 滑翔时绽放的折纸鹤翼
 */
export class OrigamiHero {
  readonly root = new THREE.Group();
  readonly shadow: THREE.Mesh;

  private visualRoot = new THREE.Group();
  private bodyPivot = new THREE.Group();
  private headPivot = new THREE.Group();
  private ahogePivot = new THREE.Group();
  private armL = new THREE.Group();
  private armR = new THREE.Group();
  private legL = new THREE.Group();
  private legR = new THREE.Group();
  private scarfTail = new THREE.Group();
  private wingL = new THREE.Group();
  private wingR = new THREE.Group();
  private wingContainer = new THREE.Group();
  private featherAura: THREE.Group;

  private faceCanvas: HTMLCanvasElement;
  private faceTex: THREE.CanvasTexture;
  private currentExpr: HeroExpr = 'idle';
  private eyeLookX = 0;
  private eyeLookY = 0;
  private renderedLookX = 0;
  private renderedLookY = 0;
  private glanceTimer = 1.6;
  private glanceTargetX = 0;
  private glanceTargetY = 0;

  private elapsed = 0;
  private runCycle = 0;
  private blinkTimer = 2.6;
  private blinkHold = 0;
  private squashY = 1;
  private squashVel = 0;
  private visualYaw = 0;
  private rollSpin = 0;
  private poundSpin = 0;
  private wingOpen = 0;

  constructor() {
    this.root.add(this.visualRoot);
    this.visualRoot.add(this.bodyPivot);

    const skinMat = inkToonMaterial(SKIN);
    const noseMat = inkToonMaterial(NOSE_CORAL);
    const hairMat = inkToonMaterial(HAIR);
    const ivoryMat = inkToonMaterial(PAPER_IVORY, { variant: 'cream' });
    const tealMat = inkToonMaterial(TUNIC_TEAL, { variant: 'cream' });
    const redMat = inkToonMaterial(VERMILION, { variant: 'vermilion' });
    const goldMat = inkToonMaterial(GOLD, { variant: 'gold', emissive: 0x6b4500, emissiveIntensity: 0.16 });
    const navyMat = inkToonMaterial(SHORTS_NAVY);

    // ===== 1. 脚下水墨落点影 =====
    const shadowGeo = new THREE.PlaneGeometry(1.32, 1.32);
    shadowGeo.rotateX(-Math.PI / 2);
    this.shadow = new THREE.Mesh(
      shadowGeo,
      new THREE.MeshBasicMaterial({
        map: getInkShadowTexture(),
        transparent: true,
        depthWrite: false,
      }),
    );

    // ===== 2. 动森标志性软萌小短腿 + 红白圆头小帆布鞋 =====
    const buildLeg = (side: -1 | 1) => {
      const pivot = new THREE.Group();
      pivot.position.set(side * 0.135, 0.31, 0);

      // 短裤裤腿
      const shorts = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.075, 0.11, 12), navyMat);
      shorts.position.y = -0.055;
      pivot.add(shorts);

      // 暖白短袜小腿
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.058, 0.12, 12), ivoryMat);
      leg.position.y = -0.14;
      pivot.add(leg);

      // 经典动森圆润红白小帆布鞋
      const shoeGroup = new THREE.Group();
      shoeGroup.position.set(0, -0.225, 0.045);

      const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.078, 0.095, 8, 12), redMat);
      upper.rotation.x = Math.PI / 2;
      upper.scale.set(1.04, 1.0, 0.85);
      upper.castShadow = true;
      addInkOutline(upper, 1.055, INK);
      shoeGroup.add(upper);

      // 白色圆头鞋尖 & 柔和白鞋底
      const toe = new THREE.Mesh(new THREE.SphereGeometry(0.064, 10, 8), ivoryMat);
      toe.position.set(0, -0.012, 0.078);
      toe.scale.set(1.06, 0.78, 0.75);
      shoeGroup.add(toe);

      const sole = new THREE.Mesh(new THREE.CapsuleGeometry(0.076, 0.09, 6, 10), ivoryMat);
      sole.rotation.x = Math.PI / 2;
      sole.scale.set(1.05, 1.04, 0.34);
      sole.position.y = -0.052;
      shoeGroup.add(sole);

      pivot.add(shoeGroup);
      return pivot;
    };
    this.legL = buildLeg(-1);
    this.legR = buildLeg(1);
    this.bodyPivot.add(this.legL, this.legR);

    // ===== 3. 动森标志性圆润梨形小身子（一体无拼接：青绿折纸印花毛衣） =====
    const torsoPts = [
      new THREE.Vector2(0.001, 0.0),
      new THREE.Vector2(0.22, 0.015),
      new THREE.Vector2(0.285, 0.09),
      new THREE.Vector2(0.275, 0.24),
      new THREE.Vector2(0.23, 0.39),
      new THREE.Vector2(0.16, 0.47),
      new THREE.Vector2(0.001, 0.49),
    ];
    const torsoGeo = new THREE.LatheGeometry(torsoPts, 20);
    // 让 UV u=0.5 恰好正对 +Z 胸口！
    torsoGeo.rotateY(Math.PI);
    const shirtMat = new THREE.MeshToonMaterial({
      map: getVillagerShirtTexture(),
      color: 0xffffff,
    });
    const torso = new THREE.Mesh(torsoGeo, shirtMat);
    torso.position.y = 0.26;
    torso.castShadow = true;
    addInkOutline(torso, 1.045, INK);
    this.bodyPivot.add(torso);

    // 脖间小巧暖朱红折纸领结/短围巾（干净利落不累赘）
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.155, 0.044, 10, 18), redMat);
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 0.735;
    addInkOutline(collar, 1.055, INK);
    this.bodyPivot.add(collar);

    // 背后一小段俏皮短飘带
    this.scarfTail.position.set(0, 0.72, -0.15);
    const tailShape = new THREE.Shape();
    tailShape.moveTo(-0.075, 0);
    tailShape.lineTo(0.075, 0);
    tailShape.lineTo(0.035, -0.26);
    tailShape.lineTo(-0.035, -0.26);
    tailShape.closePath();
    const tailGeo = new THREE.ExtrudeGeometry(tailShape, { depth: 0.022, bevelEnabled: false });
    tailGeo.rotateX(Math.PI / 2);
    const tailMesh = new THREE.Mesh(tailGeo, redMat);
    tailMesh.castShadow = true;
    addFoldEdges(tailMesh, 25, INK, 0.5);
    this.scarfTail.add(tailMesh);
    this.bodyPivot.add(this.scarfTail);

    // ===== 4. 动森同款圆润短袖 + 肉嘟嘟小圆手 =====
    const buildArm = (side: -1 | 1) => {
      const pivot = new THREE.Group();
      pivot.position.set(side * 0.23, 0.65, 0.01);

      const sleeve = new THREE.Mesh(new THREE.CapsuleGeometry(0.07, 0.11, 8, 12), tealMat);
      sleeve.position.set(side * 0.045, -0.075, 0);
      sleeve.rotation.z = side * 0.34;
      sleeve.castShadow = true;
      addInkOutline(sleeve, 1.055, INK);
      pivot.add(sleeve);

      // 经典动森软糯大圆小手（不画复杂手指，最纯净可爱！）
      const hand = new THREE.Mesh(new THREE.SphereGeometry(0.082, 12, 10), skinMat);
      hand.position.set(side * 0.095, -0.185, 0.02);
      hand.castShadow = true;
      addInkOutline(hand, 1.06, INK);
      pivot.add(hand);

      return pivot;
    };
    this.armL = buildArm(-1);
    this.armR = buildArm(1);
    this.bodyPivot.add(this.armL, this.armR);

    // ===== 5. 滑翔折纸鹤翼（落地隐藏，空中滑翔优雅展翼） =====
    this.wingContainer.position.set(0, 0.62, -0.20);
    this.bodyPivot.add(this.wingContainer);

    const buildWing = (side: -1 | 1) => {
      const pivot = new THREE.Group();
      pivot.position.set(side * 0.07, 0, 0);

      const wingShape = new THREE.Shape();
      wingShape.moveTo(0, 0.04);
      wingShape.lineTo(side * 0.80, 0.28);
      wingShape.lineTo(side * 0.60, -0.14);
      wingShape.lineTo(side * 0.20, -0.22);
      wingShape.closePath();

      const wingMesh = new THREE.Mesh(
        new THREE.ExtrudeGeometry(wingShape, { depth: 0.022, bevelEnabled: false }),
        ivoryMat,
      );
      wingMesh.castShadow = true;
      addFoldEdges(wingMesh, 20, INK, 0.62);
      pivot.add(wingMesh);

      const tipShape = new THREE.Shape();
      tipShape.moveTo(side * 0.44, 0.16);
      tipShape.lineTo(side * 0.79, 0.27);
      tipShape.lineTo(side * 0.65, 0.01);
      tipShape.closePath();
      const tipMesh = new THREE.Mesh(
        new THREE.ExtrudeGeometry(tipShape, { depth: 0.028, bevelEnabled: false }),
        goldMat,
      );
      tipMesh.position.z = -0.003;
      pivot.add(tipMesh);
      return pivot;
    };
    this.wingL = buildWing(-1);
    this.wingR = buildWing(1);
    this.wingContainer.add(this.wingL, this.wingR);

    // ===== 6. 动森灵魂大圆头 + 粉桃小三角鼻 + 灵动极简大眼 =====
    this.headPivot.position.set(0, 0.74, 0);
    this.bodyPivot.add(this.headPivot);

    // 饱满软糯的大头（横向略宽，典型动森村民萌脸比例！）
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.39, 26, 22), skinMat);
    head.position.set(0, 0.34, 0);
    head.scale.set(1.06, 0.94, 0.98);
    head.castShadow = true;
    addInkOutline(head, 1.035, INK);
    this.headPivot.add(head);

    // 动森圆圆小耳朵
    for (const side of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.078, 12, 10), skinMat);
      ear.position.set(side * 0.40, 0.31, -0.01);
      ear.scale.set(0.58, 1.0, 0.80);
      addInkOutline(ear, 1.065, INK);
      this.headPivot.add(ear);
    }

    // 动森第一视觉密码：粉桃色圆润小三角鼻（居脸正中，3/4 视角一眼认出动森味！）
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.052, 0.072, 3), noseMat);
    nose.position.set(0, 0.272, 0.394);
    nose.rotation.set(Math.PI / 2 - 0.18, Math.PI, 0);
    nose.scale.set(1.05, 0.92, 0.85);
    this.headPivot.add(nose);

    // 柔和球面鼻尖盖帽，让三角鼻像动森一样圆润不扎手
    const noseTip = new THREE.Mesh(new THREE.SphereGeometry(0.036, 10, 8), noseMat);
    noseTip.position.set(0, 0.268, 0.402);
    noseTip.scale.set(1.12, 0.88, 0.8);
    this.headPivot.add(noseTip);

    // 高清 512×384 动森风极简灵动表情面（与头部严格同心同缩放 +0.008 均匀贴合！）
    this.faceCanvas = document.createElement('canvas');
    this.faceCanvas.width = 512;
    this.faceCanvas.height = 384;
    this.faceTex = new THREE.CanvasTexture(this.faceCanvas);
    this.faceTex.colorSpace = THREE.SRGBColorSpace;
    this.drawFace('idle', 0, 0);

    const faceGeo = new THREE.SphereGeometry(
      0.398,
      20,
      16,
      -Math.PI * 0.22,
      Math.PI * 0.44,
      Math.PI * 0.38,
      Math.PI * 0.36,
    );
    faceGeo.rotateY(Math.PI / 2);
    const faceMesh = new THREE.Mesh(
      faceGeo,
      new THREE.MeshBasicMaterial({
        map: this.faceTex,
        transparent: true,
        depthWrite: false,
      }),
    );
    faceMesh.position.set(0, 0.34, 0);
    faceMesh.scale.set(1.06, 0.94, 0.98);
    this.headPivot.add(faceMesh);

    // ===== 7. 动森招牌蓬松一体圆润短发（干干净净的柔和体块，绝无碎刺！） =====
    const hairGroup = new THREE.Group();
    this.headPivot.add(hairGroup);

    // 圆润饱满的波波发盔（无缝包裹头顶与后脑）
    const hairDome = new THREE.Mesh(
      new THREE.SphereGeometry(0.415, 24, 18, 0, Math.PI * 2, 0, Math.PI * 0.60),
      hairMat,
    );
    hairDome.position.set(0, 0.355, -0.02);
    hairDome.rotation.x = -0.32;
    hairDome.scale.set(1.06, 0.95, 1.02);
    hairDome.castShadow = true;
    addInkOutline(hairDome, 1.032, INK);
    hairGroup.add(hairDome);

    // 两侧柔软圆鼓包脸发团（动森标志性的饱满弧形侧发！）
    for (const side of [-1, 1]) {
      const sideBob = new THREE.Mesh(new THREE.SphereGeometry(0.165, 14, 12), hairMat);
      sideBob.position.set(side * 0.345, 0.33, 0.08);
      sideBob.scale.set(0.62, 1.38, 1.05);
      hairGroup.add(sideBob);
    }

    // 动森经典清爽弧形刘海（一大一小两片圆润偏分齐刘海，温柔利落！）
    const bangMain = new THREE.Mesh(new THREE.SphereGeometry(0.24, 16, 12), hairMat);
    bangMain.position.set(-0.10, 0.565, 0.25);
    bangMain.scale.set(1.38, 0.56, 0.74);
    bangMain.rotation.set(0.42, 0.14, 0.16);
    hairGroup.add(bangMain);

    const bangSub = new THREE.Mesh(new THREE.SphereGeometry(0.19, 14, 12), hairMat);
    bangSub.position.set(0.18, 0.545, 0.24);
    bangSub.scale.set(1.12, 0.52, 0.72);
    bangSub.rotation.set(0.42, -0.18, -0.22);
    hairGroup.add(bangSub);

    // 后脑勺圆润发尾收边
    const backBob = new THREE.Mesh(new THREE.SphereGeometry(0.36, 16, 12), hairMat);
    backBob.position.set(0, 0.26, -0.16);
    backBob.scale.set(1.08, 0.78, 0.76);
    hairGroup.add(backBob);

    // 头顶俏皮圆润小呆毛（动森村民常见的可爱小翘发！）
    this.ahogePivot.position.set(0.03, 0.73, 0.04);
    const ahoge = new THREE.Mesh(new THREE.CapsuleGeometry(0.036, 0.11, 6, 8), hairMat);
    ahoge.position.set(0.02, 0.055, 0);
    ahoge.rotation.z = -0.45;
    this.ahogePivot.add(ahoge);
    hairGroup.add(this.ahogePivot);

    // ===== 8. 点题折纸：头顶轻巧斜戴一顶超萌迷你朱砂折纸纸船小帽（像动森小帽饰！） =====
    const miniHat = new THREE.Group();
    miniHat.position.set(-0.08, 0.715, 0.02);
    miniHat.rotation.set(-0.14, 0.12, 0.24); // 俏皮歪戴在一侧，完整展现动森圆润发型！

    // 迷你白宣纸折边底座（传统折纸小纸船造型！）
    const boatBase = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.18, 0.09, 4), ivoryMat);
    boatBase.rotation.y = Math.PI / 4;
    boatBase.scale.set(1.22, 1.0, 0.82);
    boatBase.castShadow = true;
    addInkOutline(boatBase, 1.055, INK);
    addFoldEdges(boatBase, 20, INK, 0.75);
    miniHat.add(boatBase);

    // 中央朱砂红小折纸三角帆峰
    const sail = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.22, 4), redMat);
    sail.rotation.y = Math.PI / 4;
    sail.position.y = 0.14;
    sail.scale.set(1.12, 1.0, 0.72);
    sail.castShadow = true;
    addInkOutline(sail, 1.06, INK);
    addFoldEdges(sail, 20, INK, 0.8);
    miniHat.add(sail);

    // 小帽前一枚金箔小星扣
    const pin = new THREE.Mesh(new THREE.OctahedronGeometry(0.048, 0), goldMat);
    pin.position.set(0, 0.06, 0.155);
    pin.scale.set(1, 1, 0.5);
    miniHat.add(pin);

    // 金鹤折羽强化光环
    this.featherAura = new THREE.Group();
    const plume = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.26, 4), goldMat);
    plume.position.set(0.14, 0.18, 0);
    plume.rotation.z = -0.45;
    addFoldEdges(plume, 20, INK, 0.7);
    this.featherAura.add(plume);
    const haloRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.22, 0.016, 6, 18),
      new THREE.MeshBasicMaterial({ color: 0xffe26a }),
    );
    haloRing.rotation.x = Math.PI / 2;
    haloRing.position.y = 0.30;
    this.featherAura.add(haloRing);
    this.featherAura.visible = false;
    miniHat.add(this.featherAura);

    this.headPivot.add(miniHat);
  }

  triggerSquash(targetY: number, impulseVel = 0) {
    this.squashY = targetY;
    this.squashVel = impulseVel;
  }

  /**
   * 经典《集合啦！动物森友会》极简高质感面部表情绘制
   * 特点：干净、通透、低眼位、实心亮泽黑茶瞳（带极简洁的大高光点与微弯月眼底）、圆润淡粉腮红、灵动小嘴
   */
  private drawFace(expr: HeroExpr, lookX: number, lookY: number) {
    this.currentExpr = expr;
    this.renderedLookX = lookX;
    this.renderedLookY = lookY;

    const ctx = this.faceCanvas.getContext('2d')!;
    const w = this.faceCanvas.width; // 512
    const h = this.faceCanvas.height; // 384
    ctx.clearRect(0, 0, w, h);

    // 经典动森低眼位 + 舒适可爱间距
    const eyeLX = 148;
    const eyeRX = w - 148;
    const eyeY = 172;
    const pxOff = Math.max(-11, Math.min(11, lookX * 11));
    const pyOff = Math.max(-6, Math.min(6, lookY * 6));

    // ===== 1. 动森标志性软糯圆粉腮红 =====
    for (const cx of [92, w - 92]) {
      const cy = 228;
      const g = ctx.createRadialGradient(cx, cy, 6, cx, cy, 40);
      g.addColorStop(0, 'rgba(247, 138, 128, 0.56)');
      g.addColorStop(0.68, 'rgba(247, 138, 128, 0.24)');
      g.addColorStop(1, 'rgba(247, 138, 128, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(cx, cy, 42, 30, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // ===== 2. 极轻盈小弯眉（动森表情的克制与可爱感来源） =====
    ctx.strokeStyle = '#4a3730';
    ctx.lineWidth = 7.5;
    ctx.lineCap = 'round';
    if (expr === 'glide' || expr === 'run') {
      // 元气微扬眉
      ctx.beginPath();
      ctx.moveTo(126, 110);
      ctx.quadraticCurveTo(148, 102, 170, 114);
      ctx.moveTo(w - 126, 110);
      ctx.quadraticCurveTo(w - 148, 102, w - 170, 114);
      ctx.stroke();
    } else if (expr === 'hurt') {
      ctx.beginPath();
      ctx.moveTo(128, 118);
      ctx.lineTo(166, 106);
      ctx.moveTo(w - 128, 118);
      ctx.lineTo(w - 166, 106);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.arc(eyeLX, 118 + pyOff * 0.4, 24, Math.PI * 1.24, Math.PI * 1.76);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(eyeRX, 118 + pyOff * 0.4, 24, Math.PI * 1.24, Math.PI * 1.76);
      ctx.stroke();
    }

    // ===== 3. 动森灵魂大眼（经典半圆弧/圆豆豆亮瞳，纯净可爱绝不呆滞！） =====
    if (expr === 'blink') {
      ctx.strokeStyle = '#241c1a';
      ctx.lineWidth = 10;
      ctx.lineCap = 'round';
      for (const cx of [eyeLX, eyeRX]) {
        ctx.beginPath();
        ctx.moveTo(cx - 28, eyeY + 8);
        ctx.quadraticCurveTo(cx, eyeY + 18, cx + 28, eyeY + 8);
        ctx.stroke();
      }
    } else if (expr === 'happy') {
      // 动森经典“欢呼”表情弯弯笑眼 ◠ ◠
      ctx.strokeStyle = '#241c1a';
      ctx.lineWidth = 11.5;
      ctx.lineCap = 'round';
      for (const cx of [eyeLX, eyeRX]) {
        ctx.beginPath();
        ctx.arc(cx, eyeY + 16, 28, Math.PI * 1.15, Math.PI * 1.85);
        ctx.stroke();
      }
    } else if (expr === 'hurt') {
      ctx.strokeStyle = '#241c1a';
      ctx.lineWidth = 11;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(124, eyeY - 18);
      ctx.lineTo(170, eyeY + 4);
      ctx.lineTo(124, eyeY + 24);
      ctx.moveTo(w - 124, eyeY - 18);
      ctx.lineTo(w - 170, eyeY + 4);
      ctx.lineTo(w - 124, eyeY + 24);
      ctx.stroke();
    } else if (expr === 'win') {
      // 动森“闪耀开心”星星眼
      for (const cx of [eyeLX, eyeRX]) {
        ctx.fillStyle = '#241c1a';
        ctx.beginPath();
        ctx.ellipse(cx, eyeY, 27, 34, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffe25a';
        this.drawStar(ctx, cx, eyeY, 21, 5);
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(cx - 9, eyeY - 12, 6.5, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      // 经典《动物森友会》招牌眼型：上半纯净高光圆拱亮瞳 + 下半微柔白弧（干净得像任天堂原厂！）
      for (const side of [-1, 1]) {
        const cx = side < 0 ? eyeLX : eyeRX;
        ctx.save();

        // 动森标志性“底平顶圆”软萌眼眶剪裁（比生硬椭圆温柔十倍！）
        ctx.beginPath();
        ctx.ellipse(cx, eyeY + 4, 29, 34, 0, Math.PI, Math.PI * 2); // 上半饱满圆拱
        ctx.quadraticCurveTo(cx + 29, eyeY + 34, cx, eyeY + 34); // 柔和下眼弧
        ctx.quadraticCurveTo(cx - 29, eyeY + 34, cx - 29, eyeY + 4);
        ctx.closePath();
        ctx.clip();

        // 1. 洁白眼底
        ctx.fillStyle = '#fffef9';
        ctx.fillRect(cx - 36, eyeY - 40, 72, 82);

        // 2. 经典动森实心黑茶亮瞳（随视线灵动偏移！）
        const ix = cx + pxOff * 0.85;
        const iy = eyeY + 2 + pyOff * 0.7;
        ctx.fillStyle = '#231b19';
        ctx.beginPath();
        ctx.ellipse(ix, iy, 23, 28, 0, 0, Math.PI * 2);
        ctx.fill();

        // 3. 眼瞳下缘淡淡一抹温暖茶琥珀/翡翠反光（自然透气不死黑）
        ctx.fillStyle = '#476865';
        ctx.beginPath();
        ctx.ellipse(ix, iy + 15, 14, 7, 0, 0, Math.PI * 2);
        ctx.fill();

        // 4. 动森标志性超干净大白圆形高光点（一眼点亮灵气！）
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(ix - 8, iy - 10, 8.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(ix + 9, iy + 10, 3.6, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();

        // 5. 精致圆润上眼线 + 一点点可爱小睫毛尾
        ctx.strokeStyle = '#231b19';
        ctx.lineWidth = 7.5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.ellipse(cx, eyeY + 4, 29.5, 34.5, 0, Math.PI * 1.02, Math.PI * 1.98);
        ctx.stroke();

        // 极简小睫毛点缀
        const lx = cx + side * 28;
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.moveTo(lx, eyeY + 1);
        ctx.lineTo(lx + side * 7, eyeY - 5);
        ctx.stroke();
      }
    }

    // ===== 4. 动森经典干净甜美小嘴 =====
    ctx.strokeStyle = '#68372c';
    ctx.lineWidth = 7.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    if (expr === 'happy' || expr === 'win' || expr === 'run') {
      // 经典动森开心大笑小半圆嘴 ◡（带温暖粉红舌底）
      const mw = expr === 'run' ? 22 : 27;
      ctx.fillStyle = '#e0645c';
      ctx.beginPath();
      ctx.moveTo(w / 2 - mw, 268);
      ctx.lineTo(w / 2 + mw, 268);
      ctx.arc(w / 2, 268, mw, 0, Math.PI);
      ctx.closePath();
      ctx.fill();

      ctx.save();
      ctx.clip();
      ctx.fillStyle = '#f6968e';
      ctx.beginPath();
      ctx.ellipse(w / 2, 294, 18, 11, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.stroke();
    } else if (expr === 'hurt') {
      ctx.beginPath();
      ctx.moveTo(w / 2 - 18, 286);
      ctx.quadraticCurveTo(w / 2, 272, w / 2 + 18, 286);
      ctx.stroke();
    } else if (expr === 'glide') {
      // 动森“惊讶/哇”萌萌小圆嘴 o
      ctx.fillStyle = '#e0645c';
      ctx.beginPath();
      ctx.ellipse(w / 2, 278, 12, 14, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else {
      // 动森最经典的温暖甜甜微笑弧 ‿
      ctx.beginPath();
      ctx.arc(w / 2, 264, 20, Math.PI * 0.2, Math.PI * 0.8);
      ctx.stroke();
    }

    this.faceTex.needsUpdate = true;
  }

  private drawStar(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, spikes: number) {
    ctx.beginPath();
    for (let i = 0; i < spikes * 2; i++) {
      const ang = (i / (spikes * 2)) * Math.PI * 2 - Math.PI / 2;
      const rad = i % 2 === 0 ? r : r * 0.45;
      const x = cx + Math.cos(ang) * rad;
      const y = cy + Math.sin(ang) * rad;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
  }

  update(s: HeroAnimState) {
    const dt = Math.min(s.dt, 0.05);
    this.elapsed += dt;

    // 弹性挤压拉伸
    const k = 155;
    const damp = 14;
    this.squashVel += ((1 - this.squashY) * k - this.squashVel * damp) * dt;
    this.squashY = Math.max(0.64, Math.min(1.36, this.squashY + this.squashVel * dt));
    const xzScale = 1 / Math.sqrt(this.squashY);
    this.visualRoot.scale.set(xzScale, this.squashY, xzScale);

    // 转向平滑插值
    let diff = s.facingYaw - this.visualYaw;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    this.visualYaw += diff * Math.min(1, dt * 16);
    this.visualRoot.rotation.y = this.visualYaw;

    // 受击无敌闪烁
    this.visualRoot.visible = s.invulnTimer > 0 ? Math.floor(s.invulnTimer * 18) % 2 === 0 : true;

    // 金鹤折羽光饰
    this.featherAura.visible = s.hasFeather;
    if (s.hasFeather) {
      this.featherAura.rotation.y = this.elapsed * 2.2;
    }

    const runRatio = Math.min(1, s.speed / Math.max(1, s.maxSpeed));
    this.ahogePivot.rotation.x = -0.32 * runRatio + Math.sin(this.elapsed * 6.0) * 0.14;

    if (s.rolling) {
      this.rollSpin += dt * 19;
      this.bodyPivot.rotation.x = this.rollSpin;
      this.bodyPivot.position.y = 0.45;
    } else if (s.groundPounding) {
      this.poundSpin += dt * 22;
      this.bodyPivot.rotation.x = Math.min(Math.PI * 2, this.poundSpin);
      this.bodyPivot.position.y = 0.25;
    } else {
      this.rollSpin = 0;
      this.poundSpin = 0;

      if (s.victory) {
        this.bodyPivot.rotation.x = 0;
        this.bodyPivot.rotation.z = 0;
        this.bodyPivot.position.y = Math.abs(Math.sin(this.elapsed * 7.5)) * 0.28;
        this.armL.rotation.set(0, 0, -2.35 + Math.sin(this.elapsed * 12) * 0.2);
        this.armR.rotation.set(0, 0, 2.35 - Math.sin(this.elapsed * 12) * 0.2);
        this.legL.rotation.x = 0;
        this.legR.rotation.x = 0;
        this.headPivot.rotation.y = Math.sin(this.elapsed * 5) * 0.22;
      } else if (s.grounded) {
        if (runRatio > 0.06) {
          this.runCycle += dt * (10 + runRatio * 9.5);
          const swing = Math.sin(this.runCycle) * (0.5 + runRatio * 0.65);
          this.legL.rotation.x = swing;
          this.legR.rotation.x = -swing;
          // 经典动森欢快小跑摆臂！
          this.armL.rotation.set(-swing * 0.9, 0, -0.32 - runRatio * 0.2);
          this.armR.rotation.set(swing * 0.9, 0, 0.32 + runRatio * 0.2);
          this.bodyPivot.position.y = Math.abs(Math.cos(this.runCycle)) * 0.10 * runRatio;
          this.bodyPivot.rotation.x = 0.12 * runRatio;
          this.bodyPivot.rotation.z = Math.max(-0.22, Math.min(0.22, -s.turnDelta * 0.36));
          this.headPivot.rotation.set(-0.07 * runRatio, 0, Math.sin(this.runCycle) * 0.055);
        } else {
          // 动森软萌轻晃待机（带偶尔俏皮歪头！）
          const breath = Math.sin(this.elapsed * 2.8);
          this.bodyPivot.position.y = breath * 0.022;
          this.bodyPivot.rotation.x *= 0.82;
          this.bodyPivot.rotation.z *= 0.82;
          this.legL.rotation.x *= 0.8;
          this.legR.rotation.x *= 0.8;
          this.armL.rotation.set(0, 0, -0.16 + breath * 0.045);
          this.armR.rotation.set(0, 0, 0.16 - breath * 0.045);
          this.headPivot.rotation.set(
            breath * 0.035,
            Math.sin(this.elapsed * 1.1) * 0.10,
            Math.sin(this.elapsed * 0.85) * 0.06,
          );
        }
      } else {
        this.bodyPivot.position.y = 0;
        this.bodyPivot.rotation.x = s.gliding ? 0.2 : Math.max(-0.16, Math.min(0.2, -s.vy * 0.015));
        this.bodyPivot.rotation.z = Math.max(-0.24, Math.min(0.24, -s.turnDelta * 0.35));
        if (s.gliding) {
          this.armL.rotation.set(-0.15, 0, -1.25);
          this.armR.rotation.set(-0.15, 0, 1.25);
          this.legL.rotation.x = 0.32 + Math.sin(this.elapsed * 14) * 0.14;
          this.legR.rotation.x = 0.32 - Math.sin(this.elapsed * 14) * 0.14;
        } else if (s.vy > 0) {
          this.armL.rotation.set(-0.25, 0, -0.7);
          this.armR.rotation.set(-2.3, 0, 0.3);
          this.legL.rotation.x = -0.48;
          this.legR.rotation.x = 0.4;
        } else {
          this.armL.rotation.set(-0.55, 0, -1.0);
          this.armR.rotation.set(-0.55, 0, 1.0);
          this.legL.rotation.x = Math.sin(this.elapsed * 18) * 0.3;
          this.legR.rotation.x = -Math.sin(this.elapsed * 18) * 0.3;
        }
        this.headPivot.rotation.set(s.vy > 0 ? -0.1 : 0.08, 0, 0);
      }
    }

    // 背后小飘带轻摆
    const wind = runRatio + (!s.grounded ? 0.6 : 0);
    this.scarfTail.rotation.x = -0.78 + wind * 0.55 + Math.sin(this.elapsed * (8 + wind * 8)) * (0.08 + wind * 0.12);

    // 折纸鹤翼：平时完全收拢隐藏，滑翔展开
    const wingTarget = s.gliding ? 1 : s.hasFeather && !s.grounded ? 0.65 : 0;
    this.wingOpen += (wingTarget - this.wingOpen) * Math.min(1, dt * 15);
    this.wingContainer.visible = this.wingOpen > 0.03;
    if (this.wingContainer.visible) {
      const flap = s.gliding ? Math.sin(this.elapsed * 22) * 0.26 : 0;
      const wRotY = 1.35 + (0.1 + flap - 1.35) * this.wingOpen;
      this.wingL.rotation.y = wRotY;
      this.wingR.rotation.y = -wRotY;
      const sc = 0.2 + 0.85 * this.wingOpen;
      this.wingL.scale.setScalar(sc);
      this.wingR.scale.setScalar(sc);
    }

    // 动态眼神追踪 & 活泼动森反应表情
    if (runRatio > 0.15) {
      this.glanceTargetX = Math.max(-1, Math.min(1, s.turnDelta * 2.4));
      this.glanceTargetY = !s.grounded ? (s.vy > 0 ? -0.55 : 0.6) : 0;
    } else {
      this.glanceTimer -= dt;
      if (this.glanceTimer <= 0) {
        this.glanceTimer = 1.5 + Math.random() * 2.0;
        const r = Math.random();
        if (r < 0.33) {
          this.glanceTargetX = -0.82;
          this.glanceTargetY = -0.12;
        } else if (r < 0.66) {
          this.glanceTargetX = 0.82;
          this.glanceTargetY = -0.12;
        } else {
          this.glanceTargetX = 0;
          this.glanceTargetY = 0;
        }
      }
    }
    this.eyeLookX += (this.glanceTargetX - this.eyeLookX) * Math.min(1, dt * 9);
    this.eyeLookY += (this.glanceTargetY - this.eyeLookY) * Math.min(1, dt * 9);

    let desiredExpr: HeroExpr = 'idle';
    if (s.victory) desiredExpr = 'win';
    else if (s.hurtTimer > 0) desiredExpr = 'hurt';
    else if (s.gliding) desiredExpr = 'glide';
    else if (!s.grounded && s.vy > 2.2) desiredExpr = 'happy';
    else {
      this.blinkTimer -= dt;
      if (this.blinkTimer <= 0) {
        this.blinkHold = 0.12;
        this.blinkTimer = 2.4 + Math.random() * 2.4;
      }
      if (this.blinkHold > 0) {
        this.blinkHold -= dt;
        desiredExpr = 'blink';
      } else if (runRatio > 0.45) {
        desiredExpr = 'run';
      }
    }

    const lookMoved =
      Math.abs(this.eyeLookX - this.renderedLookX) > 0.08 ||
      Math.abs(this.eyeLookY - this.renderedLookY) > 0.08;
    if (desiredExpr !== this.currentExpr || lookMoved) {
      this.drawFace(desiredExpr, this.eyeLookX, this.eyeLookY);
    }
  }
}
