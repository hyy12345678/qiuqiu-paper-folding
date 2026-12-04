export class InputManager {
  private keys = new Set<string>();
  private justPressed = new Set<string>();

  // Touch state
  touchMoveX = 0;
  touchMoveZ = 0;
  touchJumpHeld = false;
  private touchJumpQueued = false;
  private touchRollQueued = false;
  private touchPoundQueued = false;

  readonly isTouchDevice: boolean;

  constructor() {
    this.isTouchDevice = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
    window.addEventListener('keydown', this.onKeyDown, { passive: false });
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
  }

  private onKeyDown = (e: KeyboardEvent) => {
    const code = e.code;
    if (
      code === 'Space' ||
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight'
    ) {
      e.preventDefault();
    }
    if (!this.keys.has(code)) {
      this.justPressed.add(code);
    }
    this.keys.add(code);
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
  };

  private onBlur = () => {
    this.keys.clear();
    this.justPressed.clear();
    this.touchMoveX = 0;
    this.touchMoveZ = 0;
    this.touchJumpHeld = false;
  };

  queueTouchJump() {
    this.touchJumpQueued = true;
    this.touchJumpHeld = true;
  }
  releaseTouchJump() {
    this.touchJumpHeld = false;
  }
  queueTouchRoll() {
    this.touchRollQueued = true;
  }
  queueTouchPound() {
    this.touchPoundQueued = true;
  }

  /** Returns normalized XZ movement input (-1..1, screen right = +X, screen up/forward = -Z) */
  getMoveAxis(): { x: number; z: number } {
    let x = this.touchMoveX;
    let z = this.touchMoveZ;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) x -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) x += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) z -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) z += 1;
    const len = Math.hypot(x, z);
    if (len > 1) {
      x /= len;
      z /= len;
    }
    return { x, z };
  }

  get jumpHeld(): boolean {
    return this.keys.has('Space') || this.keys.has('KeyK') || this.keys.has('KeyZ') || this.touchJumpHeld;
  }

  get jumpPressed(): boolean {
    return (
      this.justPressed.has('Space') ||
      this.justPressed.has('KeyK') ||
      this.justPressed.has('KeyZ') ||
      this.touchJumpQueued
    );
  }

  get sprintHeld(): boolean {
    return this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
  }

  get rollPressed(): boolean {
    return this.justPressed.has('KeyJ') || this.justPressed.has('KeyX') || this.touchRollQueued;
  }

  get poundPressed(): boolean {
    return (
      this.justPressed.has('KeyC') ||
      this.justPressed.has('ControlLeft') ||
      this.justPressed.has('ControlRight') ||
      this.touchPoundQueued
    );
  }

  get camLeftHeld(): boolean {
    return this.keys.has('KeyQ');
  }

  get camRightHeld(): boolean {
    return this.keys.has('KeyE');
  }

  get restartPressed(): boolean {
    return this.justPressed.has('KeyR');
  }

  endFrame() {
    this.justPressed.clear();
    this.touchJumpQueued = false;
    this.touchRollQueued = false;
    this.touchPoundQueued = false;
  }
}
