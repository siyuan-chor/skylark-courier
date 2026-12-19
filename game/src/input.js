// input.js — keyboard and mouse flight controls. Arrows or A/D and the mouse
// position steer; W/S work the throttle; the mouse only steers while it is
// being moved, so keyboard pilots are never fought by a parked pointer.

export class Input {
  constructor(canvas) {
    this.keys = new Set();
    this.pressed = new Set();
    this.mouseX = 0; this.mouseY = 0; this.mouseActive = 0;
    this.click = null;
    if (typeof window === 'undefined') return;
    window.addEventListener('keydown', (e) => {
      const k = e.key.toLowerCase();
      if (!this.keys.has(k)) this.pressed.add(k);
      this.keys.add(k);
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.key.toLowerCase()));
    canvas.addEventListener('mousemove', (e) => {
      const rect = canvas.getBoundingClientRect();
      this.mouseX = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.mouseY = ((e.clientY - rect.top) / rect.height) * 2 - 1;
      this.mouseActive = 2.5;
    });
    canvas.addEventListener('mousedown', (e) => {
      const rect = canvas.getBoundingClientRect();
      this.click = {
        x: (e.clientX - rect.left) / rect.width,
        y: (e.clientY - rect.top) / rect.height,
      };
    });
  }
  // Flight axes for this frame: pitch pull-up +, roll right +, throttle delta.
  axes(dt) {
    this.mouseActive = Math.max(0, this.mouseActive - dt);
    let pitch = 0, roll = 0;
    if (this.keys.has('arrowup')) pitch -= 1;    // push stick forward: nose down
    if (this.keys.has('arrowdown')) pitch += 1;  // pull back: nose up
    if (this.keys.has('arrowleft') || this.keys.has('a')) roll -= 1;
    if (this.keys.has('arrowright') || this.keys.has('d')) roll += 1;
    if (this.mouseActive > 0 && pitch === 0 && roll === 0) {
      roll = clamp(this.mouseX * 1.5, -1, 1);
      pitch = clamp(this.mouseY * 1.4, -1, 1);
      if (Math.abs(roll) < 0.08) roll = 0;
      if (Math.abs(pitch) < 0.08) pitch = 0;
    }
    let throttleDelta = 0;
    if (this.keys.has('w') || this.keys.has('shift')) throttleDelta += 1;
    if (this.keys.has('s') || this.keys.has('control')) throttleDelta -= 1;
    return { pitch, roll, throttleDelta, brake: this.keys.has(' ') };
  }
  wasPressed(key) { return this.pressed.has(key); }
  endFrame() { this.pressed.clear(); this.click = null; }
}

function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
