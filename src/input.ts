import { clamp } from './util';

export interface TouchElements {
  joystickZone: HTMLElement;
  btnJump: HTMLElement;
  btnThrow: HTMLElement;
  btnSwallow: HTMLElement;
  btnFold: HTMLElement;
}

/**
 * 统一输入：键盘 + 触屏。
 * 边沿事件（jumpPressed 等）按“帧”累计，游戏每帧的固定步里消费后由 endFrame() 清除。
 */
export class Input {
  moveX = 0;
  sprint = false;
  jumpHeld = false;
  jumpPressed = false;
  /** 空中悬浮（触屏=按住跳，键盘=按住 S 或按住空格） */
  floatHeld = false;
  swallowPressed = false;
  aimHeld = false;
  aimReleased = false;
  /** 键盘瞄准：角度与力度 */
  aimAngle = 0.62;
  aimPower = 0.8;
  /** 触屏拉弓瞄准：指针 client 坐标（游戏内转世界坐标） */
  aimPointer: { x: number; y: number } | null = null;
  foldPressed = false;
  restartPressed = false;
  selectLevel: number | null = null;
  cardPressed = false;

  private keys = new Set<string>();
  private joy: { active: boolean; vx: number; vy: number } = { active: false, vx: 0, vy: 0 };
  private touchJumpHeld = false;
  private keyboardAiming = false;

  /** 每渲染帧调用：键盘瞄准的角度/力度调整 */
  update(dt: number, facing: 1 | -1) {
    const k = this.keys;
    const left = k.has('ArrowLeft') || k.has('KeyA');
    const right = k.has('ArrowRight') || k.has('KeyD');
    const up = k.has('ArrowUp') || k.has('KeyW');
    const down = k.has('ArrowDown') || k.has('KeyS');

    if (this.keyboardAiming && this.aimHeld) {
      // 瞄准时左右调角度、上下调力度
      const rot = 2.0 * dt;
      if (left) this.aimAngle = clamp(this.aimAngle - rot, -0.4, Math.PI + 0.4);
      if (right) this.aimAngle = clamp(this.aimAngle + rot, -0.4, Math.PI + 0.4);
      if (up) this.aimPower = clamp(this.aimPower + dt, 0.45, 1);
      if (down) this.aimPower = clamp(this.aimPower - dt, 0.45, 1);
      this.moveX = 0; // 站定瞄准
    } else {
      this.moveX = (right ? 1 : 0) - (left ? 1 : 0);
    }
    if (this.joy.active) {
      this.moveX = Math.abs(this.joy.vx) > 0.22 ? clamp(this.joy.vx, -1, 1) : 0;
      this.sprint = Math.abs(this.joy.vx) > 0.96;
    } else {
      this.sprint = k.has('ShiftLeft') || k.has('ShiftRight');
    }
    this.floatHeld = this.jumpHeld || k.has('KeyS');
    void facing;
  }

  endFrame() {
    this.jumpPressed = false;
    this.swallowPressed = false;
    this.aimReleased = false;
    this.foldPressed = false;
    this.restartPressed = false;
    this.selectLevel = null;
    this.cardPressed = false;
  }

  // ---------- 键盘 ----------
  bindKeyboard() {
    window.addEventListener('keydown', (e) => {
      if (e.repeat) return;
      const c = e.code;
      if (
        ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(c)
      )
        e.preventDefault();
      this.keys.add(c);
      if (c === 'Space' && !this.jumpHeld) this.jumpPressed = true;
      this.jumpHeld = this.jumpHeld || c === 'Space';
      if (c === 'KeyJ') this.swallowPressed = true;
      if (c === 'KeyE') this.foldPressed = true;
      if (c === 'KeyR') this.restartPressed = true;
      if (c === 'KeyF') this.cardPressed = true;
      if (c === 'KeyK' && !this.aimHeld) {
        this.aimHeld = true;
        this.keyboardAiming = true;
        this.aimPointer = null;
      }
      if (c === 'Digit1') this.selectLevel = 0;
      if (c === 'Digit2') this.selectLevel = 1;
      if (c === 'Digit3') this.selectLevel = 2;
    });
    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
      if (e.code === 'Space') {
        this.jumpHeld = false;
        this.touchJumpHeld = false;
      }
      if (e.code === 'KeyK' && this.aimHeld) {
        this.aimHeld = false;
        this.aimReleased = true;
        this.keyboardAiming = false;
      }
    });
    window.addEventListener('blur', () => {
      this.keys.clear();
      this.jumpHeld = false;
      this.aimHeld = false;
      this.joy.active = false;
    });
  }

  // ---------- 触屏 ----------
  bindTouch(el: TouchElements) {
    const zone = el.joystickZone;
    let joyId: number | null = null;
    let joyCx = 0;
    let joyCy = 0;
    const R = 56;

    const setJoy = (cx: number, cy: number, px: number, py: number) => {
      let dx = (px - cx) / R;
      let dy = (py - cy) / R;
      const len = Math.hypot(dx, dy);
      if (len > 1) {
        dx /= len;
        dy /= len;
      }
      this.joy = { active: true, vx: dx, vy: dy };
    };

    zone.addEventListener('pointerdown', (e) => {
      if (joyId !== null) return;
      joyId = e.pointerId;
      const r = zone.getBoundingClientRect();
      joyCx = r.left + r.width / 2;
      joyCy = r.top + r.height / 2;
      setJoy(joyCx, joyCy, e.clientX, e.clientY);
      zone.setPointerCapture(e.pointerId);
    });
    zone.addEventListener('pointermove', (e) => {
      if (e.pointerId !== joyId) return;
      setJoy(joyCx, joyCy, e.clientX, e.clientY);
    });
    const joyEnd = (e: PointerEvent) => {
      if (e.pointerId !== joyId) return;
      joyId = null;
      this.joy = { active: false, vx: 0, vy: 0 };
    };
    zone.addEventListener('pointerup', joyEnd);
    zone.addEventListener('pointercancel', joyEnd);

    // 跳：按下起跳（可变跳高=松开），空中按住=悬浮
    el.btnJump.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (!this.jumpHeld) this.jumpPressed = true;
      this.jumpHeld = true;
      this.touchJumpHeld = true;
    });
    const jumpUp = () => {
      if (this.touchJumpHeld) {
        this.jumpHeld = false;
        this.touchJumpHeld = false;
      }
    };
    el.btnJump.addEventListener('pointerup', jumpUp);
    el.btnJump.addEventListener('pointercancel', jumpUp);

    el.btnSwallow.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.swallowPressed = true;
    });

    // 掷：按住拖动拉弓瞄准，松手投掷
    el.btnThrow.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.aimHeld = true;
      this.keyboardAiming = false;
      this.aimPointer = { x: e.clientX, y: e.clientY };
      el.btnThrow.setPointerCapture(e.pointerId);
    });
    el.btnThrow.addEventListener('pointermove', (e) => {
      if (!this.aimHeld || this.aimPointer === null) return;
      this.aimPointer = { x: e.clientX, y: e.clientY };
    });
    const throwEnd = () => {
      if (this.aimHeld) {
        this.aimHeld = false;
        this.aimReleased = true;
        this.aimPointer = null;
      }
    };
    el.btnThrow.addEventListener('pointerup', throwEnd);
    el.btnThrow.addEventListener('pointercancel', throwEnd);

    el.btnFold.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.foldPressed = true;
    });
  }
}
