export interface GoalStats {
  levelName: string;
  stars: number;
  starsTotal: number;
  flowers: number;
  flowersTotal: number;
  deaths: number;
  time: number;
}

/** HUD：贴纸风 UI + 触屏虚拟控件，DOM overlay（不进 WebGL） */
export class Hud {
  readonly el: {
    root: HTMLElement;
    levelName: HTMLElement;
    levelNote: HTMLElement;
    stars: HTMLElement;
    flowers: HTMLElement;
    balls: HTMLElement;
    deaths: HTMLElement;
    foldBtn: HTMLElement;
    goal: HTMLElement;
    goalBody: HTMLElement;
    touch: HTMLElement;
    joystickZone: HTMLElement;
    btnJump: HTMLElement;
    btnThrow: HTMLElement;
    btnSwallow: HTMLElement;
    tabs: HTMLElement[];
    restart: HTMLElement;
  };

  onSelectLevel: (i: number) => void = () => {};
  onRestart: () => void = () => {};
  onToggleCard: () => void = () => {};

  constructor() {
    const root = document.getElementById('hud')!;
    root.innerHTML = `
      <div class="panel top-left">
        <div class="lvl-name"></div>
        <div class="lvl-note"></div>
        <div class="stats">
          <span class="stat">★ <b class="stars"></b></span>
          <span class="stat">✿ <b class="flowers"></b></span>
          <span class="stat">团 <b class="balls"></b></span>
          <span class="stat">✕ <b class="deaths"></b></span>
        </div>
      </div>
      <div class="panel top-right">
        <button class="tab" data-i="0">1 手感场</button>
        <button class="tab" data-i="1">2 翻面找宝</button>
        <button class="tab" data-i="2">3 对折搭桥</button>
        <button class="restart">↻ 重开</button>
      </div>
      <button class="fold-btn">⌒ 对折</button>
      <div class="touch">
        <div class="joystick-zone"><div class="joy-base"></div></div>
        <div class="btn-col">
          <button class="tbtn swallow">卷</button>
          <button class="tbtn throw">掷</button>
        </div>
        <button class="tbtn jump">跳</button>
      </div>
      <div class="goal hidden">
        <div class="goal-card">
          <h2>过关！</h2>
          <div class="goal-body"></div>
          <div class="goal-actions">
            <button class="again">再玩一次</button>
            <button class="next">下一关 →</button>
          </div>
        </div>
      </div>
    `;
    const q = (sel: string) => root.querySelector(sel) as HTMLElement;
    this.el = {
      root,
      levelName: q('.lvl-name'),
      levelNote: q('.lvl-note'),
      stars: q('.stars'),
      flowers: q('.flowers'),
      balls: q('.balls'),
      deaths: q('.deaths'),
      foldBtn: q('.fold-btn'),
      goal: q('.goal'),
      goalBody: q('.goal-body'),
      touch: q('.touch'),
      joystickZone: q('.joystick-zone'),
      btnJump: q('.tbtn.jump'),
      btnThrow: q('.tbtn.throw'),
      btnSwallow: q('.tbtn.swallow'),
      tabs: [...root.querySelectorAll('.tab')] as HTMLElement[],
      restart: q('.restart'),
    };
    this.el.tabs.forEach((t) =>
      t.addEventListener('click', () => this.onSelectLevel(Number(t.dataset.i))),
    );
    this.el.restart.addEventListener('click', () => this.onRestart());
    this.el.goal.querySelector('.again')!.addEventListener('click', () => {
      this.setGoal(false);
      this.onRestart();
    });
    this.el.goal.querySelector('.next')!.addEventListener('click', () => {
      this.setGoal(false);
      this.onSelectLevel(-1); // -1 = 下一关
    });

    // 触屏检测
    const isTouch = 'ontouchstart' in window || matchMedia('(pointer: coarse)').matches;
    this.el.touch.style.display = isTouch ? 'block' : 'none';
  }

  setLevelInfo(name: string, note: string, index: number) {
    this.el.levelName.textContent = name;
    this.el.levelNote.textContent = note;
    this.el.tabs.forEach((t, i) => t.classList.toggle('active', i === index));
  }

  setStats(stars: number, starsTotal: number, flowers: number, flowersTotal: number, balls: number, deaths: number) {
    this.el.stars.textContent = `${stars}/${starsTotal}`;
    this.el.flowers.textContent = `${flowers}/${flowersTotal}`;
    this.el.deaths.textContent = String(deaths);
    this.el.balls.textContent = '●'.repeat(balls) + '○'.repeat(Math.max(0, 4 - balls));
  }

  setFoldBtn(show: boolean, label = '') {
    if (show) {
      this.el.foldBtn.classList.add('show');
      if (label) this.el.foldBtn.textContent = `⌒ ${label}`;
    } else {
      this.el.foldBtn.classList.remove('show');
    }
  }

  flashNoBall() {
    this.el.balls.classList.add('flash');
    setTimeout(() => this.el.balls.classList.remove('flash'), 300);
  }

  setGoal(show: boolean, data?: GoalStats) {
    this.el.goal.classList.toggle('hidden', !show);
    if (show && data) {
      const m = Math.floor(data.time / 60);
      const s = Math.floor(data.time % 60);
      this.el.goalBody.innerHTML = `
        <div class="goal-lvl">${data.levelName}</div>
        <div>★ 折纸星 ${data.stars} / ${data.starsTotal}</div>
        <div>✿ 纸花 ${data.flowers} / ${data.flowersTotal}</div>
        <div>✕ 落纸 ${data.deaths} 次 · 用时 ${m}:${String(s).padStart(2, '0')}</div>
      `;
    }
  }
}
