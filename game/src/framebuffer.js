// framebuffer.js — a tiny software framebuffer every part of Skylark Courier draws into.
// The same code renders in the browser (blitted with putImageData) and in Node for the
// entry screenshots, so a screenshot is a pixel-exact render of the game's own code.
// Colours are packed 0xAABBGGRR to match little-endian ImageData byte order.

export function rgb(r, g, b) {
  return (0xff000000 | ((b & 255) << 16) | ((g & 255) << 8) | (r & 255)) >>> 0;
}
export function rgba(r, g, b, a) {
  return (((a & 255) << 24) | ((b & 255) << 16) | ((g & 255) << 8) | (r & 255)) >>> 0;
}
export function mixColor(c1, c2, t) {
  const r = (c1 & 255) + (((c2 & 255) - (c1 & 255)) * t);
  const g = ((c1 >> 8) & 255) + ((((c2 >> 8) & 255) - ((c1 >> 8) & 255)) * t);
  const b = ((c1 >> 16) & 255) + ((((c2 >> 16) & 255) - ((c1 >> 16) & 255)) * t);
  return rgb(r, g, b);
}
export function shade(c, f) {
  return rgb(Math.min(255, (c & 255) * f), Math.min(255, ((c >> 8) & 255) * f), Math.min(255, ((c >> 16) & 255) * f));
}

export class Framebuffer {
  constructor(w, h) {
    this.w = w; this.h = h;
    this.px = new Uint32Array(w * h);
    this.depth = new Float32Array(w * h);
  }
  clearDepth() { this.depth.fill(1e9); }
  set(x, y, c) {
    x |= 0; y |= 0;
    if (x >= 0 && x < this.w && y >= 0 && y < this.h) this.px[y * this.w + x] = c;
  }
  blend(x, y, c, a) { // a: 0..1
    x |= 0; y |= 0;
    if (x < 0 || x >= this.w || y < 0 || y >= this.h) return;
    const i = y * this.w + x, d = this.px[i];
    const r = (d & 255) + (((c & 255) - (d & 255)) * a);
    const g = ((d >> 8) & 255) + ((((c >> 8) & 255) - ((d >> 8) & 255)) * a);
    const b = ((d >> 16) & 255) + ((((c >> 16) & 255) - ((d >> 16) & 255)) * a);
    this.px[i] = rgb(r, g, b);
  }
  add(x, y, c, a) { // additive glow
    x |= 0; y |= 0;
    if (x < 0 || x >= this.w || y < 0 || y >= this.h) return;
    const i = y * this.w + x, d = this.px[i];
    const r = Math.min(255, (d & 255) + (c & 255) * a);
    const g = Math.min(255, ((d >> 8) & 255) + ((c >> 8) & 255) * a);
    const b = Math.min(255, ((d >> 16) & 255) + ((c >> 16) & 255) * a);
    this.px[i] = rgb(r, g, b);
  }
  fillRect(x, y, w, h, c) {
    x = Math.max(0, x | 0); y = Math.max(0, y | 0);
    const x2 = Math.min(this.w, x + (w | 0)), y2 = Math.min(this.h, y + (h | 0));
    for (let yy = y; yy < y2; yy++) this.px.fill(c, yy * this.w + x, yy * this.w + x2);
  }
  blendRect(x, y, w, h, c, a) {
    x |= 0; y |= 0;
    for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) this.blend(xx, yy, c, a);
  }
  line(x0, y0, x1, y1, c, thick = 1) {
    const dx = x1 - x0, dy = y1 - y0;
    const steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy))));
    for (let i = 0; i <= steps; i++) {
      const x = x0 + (dx * i) / steps, y = y0 + (dy * i) / steps;
      if (thick <= 1) this.set(x, y, c);
      else this.fillRect(x - thick / 2, y - thick / 2, thick, thick, c);
    }
  }
  circle(cx, cy, r, c, filled = false) {
    if (filled) {
      for (let y = -r; y <= r; y++) {
        const dx = Math.sqrt(r * r - y * y);
        this.fillRect(cx - dx, cy + y, dx * 2 + 1, 1, c);
      }
    } else {
      const steps = Math.max(16, (r * 6) | 0);
      for (let i = 0; i < steps; i++) {
        const a = (i / steps) * Math.PI * 2;
        this.set(cx + Math.cos(a) * r, cy + Math.sin(a) * r, c);
      }
    }
  }
  glow(cx, cy, r, c, strength = 0.5) {
    const ri = Math.ceil(r);
    for (let y = -ri; y <= ri; y++) {
      for (let x = -ri; x <= ri; x++) {
        const d = Math.sqrt(x * x + y * y) / r;
        if (d < 1) this.add(cx + x, cy + y, c, strength * (1 - d) * (1 - d));
      }
    }
  }
  panel(x, y, w, h, fill, border) {
    this.blendRect(x, y, w, h, fill, 0.72);
    this.line(x, y, x + w - 1, y, border);
    this.line(x, y + h - 1, x + w - 1, y + h - 1, border);
    this.line(x, y, x, y + h - 1, border);
    this.line(x + w - 1, y, x + w - 1, y + h - 1, border);
  }
}
