import * as THREE from 'three';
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
renderer.toneMappingExposure = 1.24;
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

function resize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(w, h);
  game.onResize(w, h);
}
window.addEventListener('resize', resize);
resize();

// 固定步长游戏循环：60Hz 逻辑，渲染每帧（原生 MSAA 锐利直出，无泛白模糊）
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
  renderer.render(game.scene, game.camera);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
