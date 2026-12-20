/** Shared input state: keyboard plus the on-screen joystick and sandbag button. */
export class Input {
  keys = new Set<string>();
  joyX = 0;
  joyY = 0;
  joyActive = false;
  bagHeld = false;
  usedTouch = false;
  moved = false;
  onPause: (() => void) | null = null;
  /** set when dash was asked for; the game clears it */
  dashQueued = false;
  onPick: ((n: number) => void) | null = null;
  onFirstGesture: (() => void) | null = null;

  constructor() {
    window.addEventListener('keydown', e => {
      this.gesture();
      const k = e.key.toLowerCase();
      if (k === 'p') {
        if (!e.repeat) this.onPause?.();
        e.preventDefault();
        return;
      }
      if (k === ' ' || k === 'j' || k === 'l') {
        if (!e.repeat) this.dashQueued = true;
        e.preventDefault();
        return;
      }
      if (k === '1' || k === '2' || k === '3') this.onPick?.(Number(k) - 1);
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) e.preventDefault();
      this.keys.add(k);
    });
    window.addEventListener('keyup', e => this.keys.delete(e.key.toLowerCase()));
    window.addEventListener('blur', () => {
      this.keys.clear();
      this.bagHeld = false;
      this.joyActive = false;
      this.joyX = this.joyY = 0;
    });
    window.addEventListener('pointerdown', e => {
      if (e.pointerType === 'touch') this.usedTouch = true;
      this.gesture();
    }, { capture: true });
  }

  private gesture(): void {
    if (this.onFirstGesture) {
      const f = this.onFirstGesture;
      f();
    }
  }

  /** Movement vector in screen space (x right, y down), length up to 1. */
  move(): [number, number] {
    let x = 0, y = 0;
    const k = this.keys;
    if (k.has('a') || k.has('arrowleft')) x -= 1;
    if (k.has('d') || k.has('arrowright')) x += 1;
    if (k.has('w') || k.has('arrowup')) y -= 1;
    if (k.has('s') || k.has('arrowdown')) y += 1;
    if (x || y) {
      const l = Math.hypot(x, y);
      return [x / l, y / l];
    }
    if (this.joyActive) return [this.joyX, this.joyY];
    return [0, 0];
  }

  bag(): boolean {
    return this.bagHeld || this.keys.has('e') || this.keys.has('shift') || this.keys.has('k');
  }
}
