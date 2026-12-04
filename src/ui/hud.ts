import type { HudSnapshot } from '../types';
import type { InputManager } from '../engine/input';

export interface HudCallbacks {
  onStart: () => void;
  onSelectCourse: (idx: number) => void;
  onRestart: () => void;
  onNext: () => void;
  onToggleMute: () => void;
}

/**
 * 水墨画卷 × 朱砂印章 UI 系统
 * 风格克制优雅、任天堂级可读性：不遮挡 3D 画面，同时提供清晰的大星印/金珠/体力反馈与触屏支持。
 */
export class InkHud {
  private root: HTMLElement;
  private titleOverlay: HTMLElement;
  private topBar: HTMLElement;
  private promptEl: HTMLElement;
  private clearOverlay: HTMLElement;
  private controlsHint: HTMLElement;
  private touchLayer: HTMLElement;

  private titleEl!: HTMLElement;
  private starsEl!: HTMLElement;
  private coinsEl!: HTMLElement;
  private hpEl!: HTMLElement;
  private scoreEl!: HTMLElement;
  private muteBtn!: HTMLButtonElement;
  private courseBtns: HTMLButtonElement[] = [];

  private clearTitleEl!: HTMLElement;
  private clearRankEl!: HTMLElement;
  private clearStatsEl!: HTMLElement;
  private clearStarsEl!: HTMLElement;

  constructor(root: HTMLElement, input: InputManager, cb: HudCallbacks) {
    this.root = root;
    this.root.innerHTML = '';

    // 1. 顶部水墨宣纸 HUD 栏
    this.topBar = document.createElement('div');
    this.topBar.className = 'hud-topbar hidden';
    this.topBar.innerHTML = `
      <div class="scroll-pill hud-left">
        <span class="seal-tag">墨纸</span>
        <div class="course-meta">
          <div class="course-title"></div>
          <div class="hud-meters">
            <span class="meter-hp"></span>
            <span class="meter-coins">● <b>0</b></span>
            <span class="meter-score">分 <b>0</b></span>
          </div>
        </div>
      </div>
      <div class="scroll-pill hud-center">
        <div class="star-slots"></div>
      </div>
      <div class="scroll-pill hud-right">
        <button class="ink-btn course-btn" data-idx="0">1-1 青绿原</button>
        <button class="ink-btn course-btn" data-idx="1">1-2 翻折阁</button>
        <button class="ink-btn restart-btn" title="重新开始 (R)">重来</button>
        <button class="ink-btn mute-btn" title="音效开关">声</button>
      </div>
    `;
    this.root.appendChild(this.topBar);

    this.titleEl = this.topBar.querySelector('.course-title')!;
    this.starsEl = this.topBar.querySelector('.star-slots')!;
    this.coinsEl = this.topBar.querySelector('.meter-coins b')!;
    this.hpEl = this.topBar.querySelector('.meter-hp')!;
    this.scoreEl = this.topBar.querySelector('.meter-score b')!;
    this.muteBtn = this.topBar.querySelector('.mute-btn')!;
    this.courseBtns = Array.from(this.topBar.querySelectorAll('.course-btn'));

    this.courseBtns.forEach((btn) => {
      btn.addEventListener('click', () => cb.onSelectCourse(Number(btn.dataset.idx)));
    });
    this.topBar.querySelector('.restart-btn')!.addEventListener('click', cb.onRestart);
    this.muteBtn.addEventListener('click', cb.onToggleMute);

    // 2. 顶部柔和提示条（机制/收集提示）
    this.promptEl = document.createElement('div');
    this.promptEl.className = 'ink-prompt hidden';
    this.root.appendChild(this.promptEl);

    // 3. 底部简洁键位提示条
    this.controlsHint = document.createElement('div');
    this.controlsHint.className = 'controls-hint hidden';
    this.controlsHint.innerHTML = `
      <span><b>WASD / 方向键</b> 3D移动</span>
      <span><b>空格</b> 跳 / 长按展翼滑翔</span>
      <span><b>Shift</b> 冲刺</span>
      <span><b>J</b> 翻滚(接跳=远跳)</span>
      <span><b>C</b> 空中下压重印</span>
      <span><b>Q/E</b> 微调视角</span>
    `;
    this.root.appendChild(this.controlsHint);

    // 4. 标题开场画卷（透明背景直接透出实时 3D 水墨折纸场景！）
    this.titleOverlay = document.createElement('div');
    this.titleOverlay.className = 'title-overlay';
    this.titleOverlay.innerHTML = `
      <div class="title-card">
        <div class="title-seal">折纸<br/>三境</div>
        <div class="title-eyebrow">水墨折纸 × 3D 立体箱庭闯关</div>
        <h1>墨纸奇旅</h1>
        <p class="title-sub">球球的折纸大陆 · Super 3D Origami Land</p>
        <div class="title-actions">
          <button class="primary-seal-btn start-btn">展开画卷 · 开始闯关</button>
        </div>
        <div class="title-keys">WASD 移动 · 空格跳跃与折翼滑翔 · J 翻滚远跳 · C 重印下压</div>
      </div>
    `;
    this.root.appendChild(this.titleOverlay);
    this.titleOverlay.querySelector('.start-btn')!.addEventListener('click', cb.onStart);

    // 5. 通关水墨画卷结算卡片
    this.clearOverlay = document.createElement('div');
    this.clearOverlay.className = 'clear-overlay hidden';
    this.clearOverlay.innerHTML = `
      <div class="clear-card">
        <div class="clear-stamp">通关</div>
        <h2 class="clear-title"></h2>
        <div class="clear-rank"></div>
        <div class="clear-stars"></div>
        <div class="clear-stats"></div>
        <div class="clear-actions">
          <button class="ink-btn clear-replay">再闯本卷</button>
          <button class="primary-seal-btn clear-next">下一卷画境 →</button>
        </div>
      </div>
    `;
    this.root.appendChild(this.clearOverlay);
    this.clearTitleEl = this.clearOverlay.querySelector('.clear-title')!;
    this.clearRankEl = this.clearOverlay.querySelector('.clear-rank')!;
    this.clearStarsEl = this.clearOverlay.querySelector('.clear-stars')!;
    this.clearStatsEl = this.clearOverlay.querySelector('.clear-stats')!;
    this.clearOverlay.querySelector('.clear-replay')!.addEventListener('click', cb.onRestart);
    this.clearOverlay.querySelector('.clear-next')!.addEventListener('click', cb.onNext);

    // 6. 触屏摇杆与动作键（移动端自动显现）
    this.touchLayer = document.createElement('div');
    this.touchLayer.className = 'touch-layer hidden';
    this.touchLayer.innerHTML = `
      <div class="joy-pad"><div class="joy-ring"><div class="joy-knob"></div></div></div>
      <div class="touch-actions">
        <button class="touch-btn btn-roll">滚</button>
        <button class="touch-btn btn-pound">压</button>
        <button class="touch-btn btn-jump">跳</button>
      </div>
    `;
    this.root.appendChild(this.touchLayer);
    if (input.isTouchDevice) {
      this.setupTouch(input);
    }
  }

  private setupTouch(input: InputManager) {
    const pad = this.touchLayer.querySelector('.joy-pad') as HTMLElement;
    const knob = this.touchLayer.querySelector('.joy-knob') as HTMLElement;
    let activeId: number | null = null;
    let cx = 0;
    let cy = 0;
    const maxR = 44;

    pad.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      activeId = e.pointerId;
      pad.setPointerCapture(e.pointerId);
      const rect = pad.getBoundingClientRect();
      cx = rect.left + rect.width / 2;
      cy = rect.top + rect.height / 2;
      updateStick(e.clientX, e.clientY);
    });
    const updateStick = (px: number, py: number) => {
      let dx = px - cx;
      let dy = py - cy;
      const dist = Math.hypot(dx, dy);
      if (dist > maxR) {
        dx = (dx / dist) * maxR;
        dy = (dy / dist) * maxR;
      }
      knob.style.transform = `translate(${dx}px, ${dy}px)`;
      input.touchMoveX = dx / maxR;
      input.touchMoveZ = dy / maxR;
    };
    pad.addEventListener('pointermove', (e) => {
      if (e.pointerId !== activeId) return;
      updateStick(e.clientX, e.clientY);
    });
    const resetStick = (e: PointerEvent) => {
      if (e.pointerId !== activeId) return;
      activeId = null;
      knob.style.transform = 'translate(0px, 0px)';
      input.touchMoveX = 0;
      input.touchMoveZ = 0;
    };
    pad.addEventListener('pointerup', resetStick);
    pad.addEventListener('pointercancel', resetStick);

    const btnJump = this.touchLayer.querySelector('.btn-jump')!;
    btnJump.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      input.queueTouchJump();
    });
    btnJump.addEventListener('pointerup', () => input.releaseTouchJump());
    btnJump.addEventListener('pointercancel', () => input.releaseTouchJump());

    this.touchLayer.querySelector('.btn-roll')!.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      input.queueTouchRoll();
    });
    this.touchLayer.querySelector('.btn-pound')!.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      input.queueTouchPound();
    });
  }

  render(s: HudSnapshot) {
    this.titleOverlay.classList.toggle('hidden', s.phase !== 'title');
    this.topBar.classList.toggle('hidden', s.phase === 'title');
    this.controlsHint.classList.toggle('hidden', s.phase !== 'play');
    this.clearOverlay.classList.toggle('hidden', s.phase !== 'clear');

    const isTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
    this.touchLayer.classList.toggle('hidden', !isTouch || s.phase !== 'play');

    this.titleEl.textContent = `${s.courseCode} · ${s.courseTitle}`;
    this.coinsEl.textContent = String(s.coins);
    this.scoreEl.textContent = String(s.score);

    // 体力墨心 + 金鹤折羽护盾徽标
    let hearts = '';
    for (let i = 0; i < s.maxHp; i++) {
      hearts += `<span class="hp-dot ${i < s.hp ? 'full' : 'empty'}"></span>`;
    }
    if (s.hasFeather) {
      hearts += `<span class="feather-badge">✦ 金鹤羽</span>`;
    }
    this.hpEl.innerHTML = hearts;

    // 3 枚大型金色折纸星印槽
    this.starsEl.innerHTML = s.stars
      .map(
        (got, i) =>
          `<span class="star-slot ${got ? 'got' : ''}" title="金色折纸星印 ${i + 1}">★</span>`,
      )
      .join('');

    this.courseBtns.forEach((b, i) => {
      b.classList.toggle('active', i === s.courseIndex);
    });
    this.muteBtn.textContent = s.muted ? '静' : '声';

    // Prompt toast
    if (s.promptText && s.phase === 'play') {
      this.promptEl.textContent = s.promptText;
      this.promptEl.classList.remove('hidden');
    } else {
      this.promptEl.classList.add('hidden');
    }

    // Clear card
    if (s.phase === 'clear') {
      this.clearTitleEl.textContent = `${s.courseCode} · ${s.courseTitle}`;
      this.clearRankEl.textContent = `${s.clearRank ?? '朱印 · 圆满'}  (+${s.clearFlagBonus ?? 0} 旗杆加分)`;
      this.clearStarsEl.innerHTML = s.stars
        .map((got) => `<span class="clear-star ${got ? 'got' : ''}">★</span>`)
        .join('');
      const mins = Math.floor(s.timeSec / 60);
      const secs = Math.floor(s.timeSec % 60).toString().padStart(2, '0');
      this.clearStatsEl.innerHTML = `
        <span>折纸金珠 <b>${s.coins}</b></span>
        <span>总分 <b>${s.score}</b></span>
        <span>用时 <b>${mins}:${secs}</b></span>
      `;
    }
  }
}
