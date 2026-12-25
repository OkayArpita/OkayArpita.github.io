import fragment from './project-foil.frag?raw';
import { createPass } from './webgl-pass';

const vertex = `#version 300 es
out vec2 uv;
void main() {
  vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  uv = vec2(p.x, 1.-p.y);
  gl_Position = vec4(p*2.-1.,0.,1.);
}`;

function foilRenderer(canvas: HTMLCanvasElement) {
  const pass = createPass(canvas, vertex, fragment);
  if (!pass) return;
  const { gl, uniform } = pass;
  const size = uniform('size'),
    cover = uniform('cover');
  const pointer = uniform('pointer'),
    tilt = uniform('tilt');
  return {
    fit(face: HTMLElement) {
      const image = face.querySelector<HTMLElement>('.cover')!;
      const w = face.clientWidth,
        h = face.clientHeight;
      const scale = Math.min(devicePixelRatio, 2, 1024 / Math.max(w, h));
      canvas.width = Math.round(w * scale);
      canvas.height = Math.round(h * scale);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(size, w, h);
      gl.uniform4f(
        cover,
        image.offsetLeft / w,
        image.offsetTop / h,
        (image.offsetLeft + image.offsetWidth) / w,
        (image.offsetTop + image.offsetHeight) / h,
      );
    },
    render(x: number, y: number, tx: number, ty: number) {
      gl.uniform2f(pointer, x, y);
      gl.uniform2f(tilt, tx, ty);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
  };
}

// One shared overlay for the closest card. The untransformed link is the
// hit target, so tilt never moves the area that controls the interaction.
export function mountFoil(gallery: HTMLElement) {
  const cards = [...gallery.querySelectorAll<HTMLElement>('.work')];
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const canvas = document.createElement('canvas');
  canvas.className = 'foil';
  canvas.setAttribute('aria-hidden', 'true');
  let renderer: ReturnType<typeof foilRenderer>;
  let initialized = false;
  let face: HTMLElement | null = null;
  let x = 0,
    y = 0,
    targetX = 0,
    targetY = 0,
    amount = 0,
    target = 0;
  let frame = 0,
    last = 0;

  function queue() {
    if (!frame) frame = requestAnimationFrame(draw);
  }
  function draw(time: number) {
    frame = 0;
    if (!face) return;
    const blend = motion.matches ? 1 : 1 - Math.exp(-10 * Math.min(0.1, (time - last) / 1000));
    last = time;
    x += (targetX - x) * blend;
    y += (targetY - y) * blend;
    amount += (target - amount) * blend;
    const tx = motion.matches ? 0 : x * 0.16 * amount;
    const ty = motion.matches ? 0 : -y * 0.12 * amount;
    face.style.transform = `rotateX(${ty}rad) rotateY(${tx}rad)`;
    canvas.style.setProperty('--reveal', String(amount));
    if (renderer) renderer.render(x, y, tx, ty);
    else {
      canvas.style.setProperty('--x', (x + 1) * 50 + '%');
      canvas.style.setProperty('--y', (y + 1) * 50 + '%');
    }
    if (Math.abs(x - targetX) + Math.abs(y - targetY) + Math.abs(amount - target) > 0.002) queue();
    else if (!target) reset();
  }

  const resize = new ResizeObserver(() => {
    if (face) {
      renderer?.fit(face);
      queue();
    }
  });
  function reset() {
    resize.disconnect();
    face?.style.removeProperty('transform');
    canvas.remove();
    face = null;
    amount = 0;
  }
  function setup() {
    initialized = true;
    renderer = foilRenderer(canvas);
    canvas.classList.toggle('fallback', !renderer);
    if (face) renderer?.fit(face);
    queue();
  }
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    renderer = undefined;
    canvas.classList.add('fallback');
    queue();
  });
  canvas.addEventListener('webglcontextrestored', setup);

  const clamp = (n: number) => Math.min(1, Math.max(-1, n));
  function track(event: PointerEvent) {
    if (!event.isPrimary) return;
    let nearest: HTMLElement | null = null;
    let best = 0;
    for (const card of cards) {
      if (card.hidden) continue;
      const box = card.getBoundingClientRect();
      const dx = event.clientX - box.left - box.width / 2;
      const dy = event.clientY - box.top - box.height / 2;
      const distance = Math.hypot(
        Math.max(0, Math.abs(dx) - box.width / 2),
        Math.max(0, Math.abs(dy) - box.height / 2),
      );
      const proximity = 1 - distance / Math.min(90, box.width * 0.3);
      if (proximity <= best) continue;
      best = proximity;
      nearest = card;
      targetX = clamp((2 * dx) / box.width);
      targetY = clamp((2 * dy) / box.height);
    }
    if (!nearest) return leave();
    const next = nearest.querySelector<HTMLElement>('.project-face')!;
    if (next !== face) {
      reset();
      face = next;
      x = targetX;
      y = targetY;
      canvas.style.setProperty('--reveal', '0');
      face.append(canvas);
      if (!initialized) setup();
      else renderer?.fit(face);
      resize.observe(face);
    }
    target = best * best * (3 - 2 * best);
    queue();
  }
  function leave() {
    target = 0;
    if (face) queue();
  }
  gallery.addEventListener('pointermove', track);
  gallery.addEventListener('pointerdown', track);
  gallery.addEventListener('pointerleave', leave);
  gallery.addEventListener('pointercancel', leave);
  gallery.addEventListener('pointerup', (e) => {
    if (e.pointerType !== 'mouse') leave();
  });
  window.addEventListener('blur', leave);
  window.addEventListener('scroll', leave, { passive: true });
  motion.addEventListener('change', leave);
}
