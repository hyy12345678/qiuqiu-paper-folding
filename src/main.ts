import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { CFG } from './config';
import { Input } from './input';
import { Sfx } from './audio';
import { Game } from './game';
import { Hud } from './hud';
import './style.css';

const canvas = document.getElementById('game') as HTMLCanvasElement;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.06;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

const sfx = new Sfx();
const unlock = () => sfx.ensure();
window.addEventListener('pointerdown', unlock);
window.addEventListener('keydown', unlock);

const hud = new Hud();
const input = new Input();
input.bindKeyboard();
input.bindTouch({
  joystickZone: hud.el.joystickZone,
  btnJump: hud.el.btnJump,
  btnThrow: hud.el.btnThrow,
  btnSwallow: hud.el.btnSwallow,
  btnFold: hud.el.foldBtn,
});

const game = new Game(renderer, sfx, hud);
hud.onSelectLevel = (i) => game.loadLevel(i < 0 ? (game.levelIndex + 1) % 3 : i);
hud.onRestart = () => game.loadLevel(game.levelIndex);
hud.onToggleCard = () => game.toggleCardHold();

/**
 * 《耀西的手工世界》招牌微缩移轴景深（Tilt-Shift Miniature DoF）+ 暖阳色彩润色后处理：
 * 上下边缘柔和失焦，中间游玩层锐利清晰，瞬间强化“摆在台灯下的桌面微缩模型”电影感。
 */
const DioramaTiltShiftShader = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    uResolution: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform vec2 uResolution;
    varying vec2 vUv;

    void main() {
      // 游玩焦点带在画面中段（y = 0.44），顶部与最底部轻微移轴失焦
      float dist = abs(vUv.y - 0.44);
      float blur = smoothstep(0.28, 0.56, dist) * 2.4;
      vec2 texel = 1.0 / max(uResolution, vec2(1.0));

      vec4 col = texture2D(tDiffuse, vUv);
      if (blur > 0.05) {
        vec4 sum = col * 0.24;
        sum += texture2D(tDiffuse, vUv + vec2( blur,  0.0) * texel) * 0.12;
        sum += texture2D(tDiffuse, vUv + vec2(-blur,  0.0) * texel) * 0.12;
        sum += texture2D(tDiffuse, vUv + vec2( 0.0,  blur) * texel) * 0.12;
        sum += texture2D(tDiffuse, vUv + vec2( 0.0, -blur) * texel) * 0.12;
        sum += texture2D(tDiffuse, vUv + vec2( blur * 0.7,  blur * 0.7) * texel) * 0.07;
        sum += texture2D(tDiffuse, vUv + vec2(-blur * 0.7,  blur * 0.7) * texel) * 0.07;
        sum += texture2D(tDiffuse, vUv + vec2( blur * 0.7, -blur * 0.7) * texel) * 0.07;
        sum += texture2D(tDiffuse, vUv + vec2(-blur * 0.7, -blur * 0.7) * texel) * 0.07;
        col = sum;
      }

      // 轻微暖阳鲜明度增强（手工玩具明快通透感）
      float luma = dot(col.rgb, vec3(0.2126, 0.7152, 0.0722));
      col.rgb = mix(vec3(luma), col.rgb, 1.12);
      col.rgb *= vec3(1.02, 1.005, 0.975);

      gl_FragColor = col;
    }
  `,
};

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(game.scene, game.camera));

const bloomPass = new UnrealBloomPass(
  new THREE.Vector2(window.innerWidth, window.innerHeight),
  0.22, // 轻柔高光辉光，不糊画面
  0.55,
  0.88,
);
composer.addPass(bloomPass);

const tiltShiftPass = new ShaderPass(DioramaTiltShiftShader);
composer.addPass(tiltShiftPass);

composer.addPass(new OutputPass());

function resize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  const pr = Math.min(window.devicePixelRatio, 2);
  renderer.setPixelRatio(pr);
  renderer.setSize(w, h);
  composer.setPixelRatio(pr);
  composer.setSize(w, h);
  bloomPass.resolution.set(w, h);
  tiltShiftPass.uniforms.uResolution.value.set(w, h);
  game.onResize(w, h);
}
window.addEventListener('resize', resize);
resize();

// 固定步长游戏循环：60Hz 逻辑，渲染每帧
let last = performance.now();
let acc = 0;

function frame(now: number) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  acc += dt;
  input.update(dt, game.playerFacing());

  let ran = false;
  while (acc >= CFG.dt) {
    game.update(CFG.dt, input);
    acc -= CFG.dt;
    ran = true;
  }
  void ran;
  // 关卡切换 / 重开 / 折纸卡
  if (input.selectLevel !== null) game.loadLevel(input.selectLevel);
  if (input.restartPressed) game.loadLevel(game.levelIndex);
  if (input.cardPressed) game.toggleCardHold();
  input.endFrame();
  composer.render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
