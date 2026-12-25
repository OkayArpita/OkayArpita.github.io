// Circular adaptation of the line mode in vgpu's Triangle LED Hero
// https://vgpu.sh/examples/triangle-led-front (MIT, see public/VGPU-LICENSE.txt).
const COUNT = 72;
const TAU = 2 * Math.PI;
const RADIUS = (720 * (180 / 630) * 0.8) / 2;
const clamp = (v: number) => Math.max(0, Math.min(1, v));
const smooth = (dt: number, seconds: number) => 1 - Math.exp(-dt / seconds);

const bands = [
  { speed: -3.302, sizeHz: 0.41, sizePhase: 0, fadeHz: 0.52, fadePhase: Math.PI / 2 },
  { speed: -2.355, sizeHz: 0.31, sizePhase: 2.1, fadeHz: 0.38, fadePhase: 0.4 },
  { speed: -1.636, sizeHz: 0.23, sizePhase: 4.2, fadeHz: 0.28, fadePhase: -0.6 },
];

// Top → left → bottom → right. Match the three edge colours in linear RGB
// and normalize luminance before the colour transition, as in led-buffer.ts.
function emitter(index: number) {
  const a = (TAU * (index + 0.5)) / COUNT;
  const x = -Math.sin(a),
    y = -Math.cos(a);
  const weight = (dx: number, dy: number) => (1 + (RADIUS * Math.hypot(x - dx, y - dy)) / 173) ** -3;
  const left = weight(-Math.sqrt(3) / 2, -0.5);
  const base = weight(0, 1);
  const right = weight(Math.sqrt(3) / 2, -0.5);
  const r = 0.896269 * left;
  const g = 0.027321 * left + 0.40724 * base + 0.278894 * right;
  const b = 0.051269 * left + 0.048172 * base + right;
  const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return { x, y, tint: [r / luma, g / luma, b / luma], glow: 0 };
}

export function createLeds() {
  const lights = Array.from({ length: COUNT }, (_, i) => emitter(i));
  const rgb = new Float32Array(COUNT * 3);
  const coverage = new Float32Array(COUNT);
  let clock = 0,
    colour = 0,
    minimum = 0.05,
    hover = 0;
  let hovering = false;

  return (dt: number, x: number, y: number, active: boolean, target: number, reduced: boolean) => {
    const distance = Math.hypot(x, y);
    const inside = active && distance <= 1;
    hovering = active && !inside && distance - 1 < 1.2 * (hovering ? 1.2 : 1);
    colour += (target - colour) * (reduced ? 1 : smooth(dt, 0.2));
    if (Math.abs(colour - target) < 0.0001) colour = target;
    minimum += ((inside ? 0.2 : 0.05) - minimum) * smooth(dt, 0.2);
    hover += (Number(hovering) - hover) * smooth(dt, 0.3);
    clock += dt * (1 + 9 * Math.sin(colour * Math.PI));

    // Three moving bands with independent widths, speeds and fades.
    coverage.fill(0);
    for (const band of bands) {
      const center = (6 + clock * band.speed) % COUNT;
      const half = 16.2 + 4.2 * Math.sin(clock * band.sizeHz + band.sizePhase);
      const fade = 0.5 + 0.5 * Math.sin(clock * band.fadeHz + band.fadePhase);
      for (let i = 0; i < COUNT; i++) {
        const d = Math.abs(((i - center + 1.5 * COUNT) % COUNT) - COUNT / 2);
        coverage[i] = Math.max(coverage[i], clamp(2 - (2 * d) / half) * fade);
      }
    }

    const response = smooth(dt, 0.23);
    const cosLimit = Math.cos((100 * Math.PI) / 180);
    for (let i = 0; i < COUNT; i++) {
      const led = lights[i];
      const dx = x - led.x,
        dy = y - led.y;
      const d = Math.hypot(dx, dy);
      const facing = d < 0.0001 ? 1 : clamp(1 - (dx * led.x + dy * led.y) / (d * cosLimit));
      const t = clamp((d * RADIUS) / 165);
      const lift = active ? facing * (1 - t * t * (3 - 2 * t)) : 0;
      led.glow += (lift - led.glow) * response;
      const line = coverage[i] * (1 - hover);
      const value = line + (1 - line) * led.glow * hover;
      const power = minimum + (1 - minimum) * value;
      for (let j = 0; j < 3; j++) rgb[3 * i + j] = power * (1 + (led.tint[j] - 1) * colour);
    }
    return { rgb, colour };
  };
}
