import * as THREE from 'three';

/** 程序化折痕法线贴图（art spike #1）：折痕处左右法线反向，光扫过会“亮一下” */
let foldTex: THREE.CanvasTexture | null = null;export function foldNormalTexture(): THREE.CanvasTexture {
  if (foldTex) return foldTex;
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d')!;
  g.fillStyle = 'rgb(128,128,255)';
  g.fillRect(0, 0, 256, 256);
  const crease = (x: number, vertical: boolean) => {
    // 凹折痕：一侧偏左、一侧偏右
    g.fillStyle = 'rgba(88,128,255,0.9)';
    g.fillStyle = 'rgb(92,128,255)';
    if (vertical) g.fillRect(x - 2, 0, 2, 256);
    else g.fillRect(0, x - 2, 256, 2);
    g.fillStyle = 'rgb(168,128,255)';
    if (vertical) g.fillRect(x, 0, 2, 256);
    else g.fillRect(0, x, 256, 2);
  };
  crease(52, true); crease(150, true); crease(230, true);
  crease(90, false); crease(200, false);
  // 细密纸纤维噪点
  for (let i = 0; i < 300; i++) {
    const v = 128 + (Math.random() * 20 - 10) | 0;
    g.fillStyle = `rgba(${v},${v},255,0.25)`;
    g.fillRect(Math.random() * 256 | 0, Math.random() * 256 | 0, 2, 1);
  }
  foldTex = new THREE.CanvasTexture(c);
  foldTex.wrapS = foldTex.wrapT = THREE.RepeatWrapping;
  return foldTex;
}

export interface PaperOpts {
  transparent?: boolean;
  opacity?: number;
  normalScale?: number;
}

/** ---------------------------------------------------------------
 * 《耀西的手工世界》式材质词表（程序化生成，免费且免外部素材）：
 * - 瓦楞纸板（corrugated）：场景地台侧面
 * - 毛毡（felt）：角色与草皮的绒面
 * - 贵重感（shiny）：收集品用的光亮塑料/金属
 * 材质分工原则：场景=手工硬质材料，角色=软绒毛毡，收集品=光亮贵重材料。
 * --------------------------------------------------------------- */

let corrTex: THREE.CanvasTexture | null = null;

/** 瓦楞纸板纹理（白色底 + 瓦楞条纹，材质 color 负责染色） */
export function corrugatedTexture(): THREE.CanvasTexture {
  if (corrTex) return corrTex;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  g.fillStyle = '#ffffff';
  g.fillRect(0, 0, 128, 128);
  for (let x = 0; x < 128; x += 8) {
    g.fillStyle = 'rgba(0,0,0,0.16)';
    g.fillRect(x, 0, 3, 128);
    g.fillStyle = 'rgba(0,0,0,0.07)';
    g.fillRect(x + 3, 0, 2, 128);
    g.fillStyle = 'rgba(255,255,255,0.85)';
    g.fillRect(x + 5, 0, 2, 128);
  }
  corrTex = new THREE.CanvasTexture(c);
  corrTex.colorSpace = THREE.SRGBColorSpace;
  corrTex.wrapS = corrTex.wrapT = THREE.RepeatWrapping;
  return corrTex;
}

/** 按平台尺寸克隆出密度正确的瓦楞纹理 */
export function corrugatedClone(w: number, h: number): THREE.CanvasTexture {
  const t = corrugatedTexture().clone();
  t.needsUpdate = true;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(Math.max(1, w / 1.4), Math.max(1, h / 1.4));
  return t;
}

let feltTex: THREE.CanvasTexture | null = null;

/** 毛毡纹理：白底 + 大量细小纤维短笔（材质 color 染色） */
export function feltTexture(): THREE.CanvasTexture {
  if (feltTex) return feltTex;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  g.fillStyle = '#ffffff';
  g.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 900; i++) {
    const x = Math.random() * 128;
    const y = Math.random() * 128;
    const a = Math.random() * Math.PI;
    const len = 2 + Math.random() * 4;
    g.strokeStyle = `rgba(0,0,0,${0.04 + Math.random() * 0.08})`;
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len);
    g.stroke();
  }
  for (let i = 0; i < 200; i++) {
    g.fillStyle = `rgba(255,255,255,${0.1 + Math.random() * 0.2})`;
    g.fillRect(Math.random() * 128, Math.random() * 128, 2, 2);
  }
  feltTex = new THREE.CanvasTexture(c);
  feltTex.colorSpace = THREE.SRGBColorSpace;
  feltTex.wrapS = feltTex.wrapT = THREE.RepeatWrapping;
  return feltTex;
}

export function feltClone(rx = 2, ry = 2): THREE.CanvasTexture {
  const t = feltTexture().clone();
  t.needsUpdate = true;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rx, ry);
  return t;
}

/** 光亮“贵重”材质（收集品）：低粗糙 + 微金属 + 微发光 */
export function shinyMaterial(color: THREE.ColorRepresentation, opts: { transparent?: boolean } = {}): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: 0.28,
    metalness: 0.25,
    emissive: new THREE.Color(color).multiplyScalar(0.22),
    transparent: opts.transparent ?? false,
  });
}

/** 统一纸材质：低粗糙、双面、折痕法线 */
export function paperMaterial(color: THREE.ColorRepresentation, opts: PaperOpts = {}): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({
    color,
    roughness: 0.88,
    metalness: 0,
    side: THREE.DoubleSide,
    transparent: opts.transparent ?? false,
    opacity: opts.opacity ?? 1,
  });
  m.normalMap = foldNormalTexture();
  m.normalScale = new THREE.Vector2(opts.normalScale ?? 0.35, opts.normalScale ?? 0.35);
  return m;
}

/**
 * Art spike #2：可折叠纸卡。
 * 顶点着色器把右半沿中折线折起（uFold 0→1 = 0→180°），演示对折的纸张观感。
 */
export class FoldCard {
  readonly mesh: THREE.Mesh;
  private mat: THREE.ShaderMaterial;

  constructor(color = '#f7f2e2') {
    const geo = new THREE.PlaneGeometry(2.4, 1.7, 32, 1);
    this.mat = new THREE.ShaderMaterial({
      uniforms: {
        uFold: { value: 0 },
        uColor: { value: new THREE.Color(color) },
        uEdge: { value: new THREE.Color('#c9bfa5') },
      },
      vertexShader: /* glsl */ `
        uniform float uFold;
        varying float vX;
        varying float vFold;
        void main() {
          vec3 p = position;
          float a = uFold * 3.14159265;
          if (p.x > 0.0) {
            p = vec3(p.x * cos(a), p.y, p.x * sin(a));
          }
          vX = position.x;
          vFold = uFold;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uColor;
        uniform vec3 uEdge;
        varying float vX;
        varying float vFold;
        void main() {
          vec3 c = uColor;
          // 折痕处微暗（AO 感）
          float crease = smoothstep(0.5, 0.0, abs(vX));
          c = mix(c, uEdge, crease * 0.55);
          // 背面稍暗——纸背面的第一观感
          if (!gl_FrontFacing) c *= 0.82;
          gl_FragColor = vec4(c, 1.0);
        }
      `,
      side: THREE.DoubleSide,
    });
    this.mesh = new THREE.Mesh(geo, this.mat);
  }

  set fold(t: number) {
    this.mat.uniforms.uFold.value = Math.max(0, Math.min(1, t));
  }
  get fold(): number {
    return this.mat.uniforms.uFold.value as number;
  }
}
