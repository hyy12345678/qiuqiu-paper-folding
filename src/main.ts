import './style.css';
import { InputManager } from './engine/input';
import { InkOrigamiGame } from './engine/game';
import { InkHud } from './ui/hud';
import type { HudSnapshot } from './types';

const canvas = document.getElementById('game') as HTMLCanvasElement;
const hudRoot = document.getElementById('hud') as HTMLElement;

const input = new InputManager();
let hud!: InkHud;
let game!: InkOrigamiGame;

const onHud = (snap: HudSnapshot) => {
  if (hud) hud.render(snap);
};

game = new InkOrigamiGame(canvas, input, onHud);
hud = new InkHud(hudRoot, input, {
  onStart: () => game.startGame(),
  onSelectCourse: (idx) => game.selectCourse(idx),
  onRestart: () => game.restartCourse(),
  onNext: () => game.nextCourse(),
  onToggleMute: () => game.toggleMute(),
});

// Trigger initial HUD render
game.syncHud();
game.resize();
window.addEventListener('resize', () => game.resize());

// Enter / Space on title screen immediately unfolds the scroll
window.addEventListener('keydown', (e) => {
  if (e.code === 'Enter' || e.code === 'Space') {
    game.startGame();
  }
});

let last = performance.now();
function loop(now: number) {
  const dt = (now - last) / 1000;
  last = now;
  game.update(dt);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
