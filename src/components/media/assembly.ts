import {
  Box3,
  BackSide,
  DepthTexture,
  Spherical,
  DirectionalLight,
  DoubleSide,
  Group,
  HemisphereLight,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  OrthographicCamera,
  PCFShadowMap,
  Plane,
  PlaneGeometry,
  Raycaster,
  Scene,
  ShadowMaterial,
  Vector2,
  Vector3,
  WebGLRenderer,
  WebGLRenderTarget,
} from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { assemblies } from '../projects/assemblies';

// Approximate light transport through the first visible layer, in metres.
// Orthographic depth is linear, so no perspective correction is needed.
function jadeFinish(depth: DepthTexture, camera: OrthographicCamera) {
  const jade = new MeshStandardMaterial({ color: 0x096052, roughness: 0.24, side: DoubleSide });
  jade.onBeforeCompile = (shader) => {
    shader.uniforms.backFaces = { value: depth };
    shader.uniforms.depthRange = { value: camera.far - camera.near };
    shader.fragmentShader =
      'uniform sampler2D backFaces; uniform float depthRange;\n' + shader.fragmentShader;
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `
      float back = texelFetch(backFaces, ivec2(gl_FragCoord.xy), 0).r;
      float thickness = max(0., back - gl_FragCoord.z) * depthRange;
      float edge = pow(1. - clamp(normal.z,0.,1.), 2.5);
      float wrap = .5 + .5*dot(normal,directionalLights[0].direction);
      vec3 transmit = exp(-thickness * vec3(490.,135.,245.));
      float gradient = smoothstep(-.08,.09,-vViewPosition.y);
      outgoingLight += vec3(.25,.9,.55)*transmit*(.13+.64*wrap)*(.45+.55*gradient);
      outgoingLight += vec3(.58,.94,.88)*edge*(.22+.58*wrap);
      #include <opaque_fragment>
    `,
    );
  };
  return jade;
}

export async function mountViewer(
  dialog: HTMLDialogElement,
  src: string,
  assembly: string,
  signal: AbortSignal,
) {
  const {
    parts,
    pose,
    motion,
    camera: initialDirection,
    sectionFrom,
    fixedFrame,
    exposure = 1,
  } = assemblies[assembly as keyof typeof assemblies];
  const canvas = dialog.querySelector('canvas')!;
  const form = dialog.querySelector('form')!;
  const select = form.querySelector('select')!;
  const sliders = [...form.querySelectorAll('input')];
  const primary = form.elements.namedItem(motion.name) as HTMLInputElement;
  const play = form.querySelector<HTMLButtonElement>('[data-play]');
  const value = (name: string) =>
    (form.elements.namedItem(name) as HTMLInputElement | null)?.valueAsNumber ?? 0;
  const radians = Math.PI / 180;
  const views = [...dialog.querySelectorAll<HTMLButtonElement>('[data-view]')];
  const looks = [...form.querySelectorAll<HTMLButtonElement>('[data-look]')];
  const response = await fetch(src, { signal });
  if (!response.ok) throw new Error('Model HTTP ' + response.status);
  const { scene: model } = await new GLTFLoader()
    .setMeshoptDecoder(MeshoptDecoder)
    .parseAsync(await response.arrayBuffer(), '');
  if (signal.aborted) return;

  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  const scene = new Scene();
  const camera = new OrthographicCamera(-1, 1, 1, -1, 0.01, 4);
  const controls = new OrbitControls(camera, canvas);
  controls.minZoom = 0.5;
  controls.maxZoom = 8;
  controls.enablePan = false;
  const bounds = new Box3();
  const section = new Plane(sectionFrom === 'front' ? new Vector3(1, 0, 0) : new Vector3(0, 0, -1));
  const dark = document.documentElement.dataset.theme?.endsWith('-dark');
  const original = new MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.6,
    metalness: 0.08,
    side: DoubleSide,
  });
  original.color.setScalar(exposure);
  const wire = new MeshBasicMaterial({ color: dark ? 0x9ed7ff : 0x1d498c, wireframe: true });
  // Draw the surfaces first so the wireframe only shows visible triangles.
  const underlay = new MeshBasicMaterial({
    color: dark ? 0x172841 : 0xeff6ff,
    side: DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: 1,
    polygonOffsetUnits: 1,
  });
  const back = new WebGLRenderTarget(1, 1, { depthTexture: new DepthTexture(1, 1) });
  const backFace = new MeshBasicMaterial({ side: BackSide, colorWrite: false });
  const jade = jadeFinish(back.depthTexture!, camera);
  const finishes = [original, jade, wire];
  const key = new DirectionalLight(0xfff7ef, 1.98);
  const rim = new DirectionalLight(0xd2e6ff, 1.05);
  rim.position.set(0.4, 0.45, -0.6);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, {
    left: -0.35,
    right: 0.35,
    top: 0.35,
    bottom: -0.35,
    near: 0.01,
    far: 2,
  });
  key.shadow.normalBias = 0.00042;
  key.shadow.bias = -0.00018;
  scene.add(key, rim, new HemisphereLight(0xffffff, 0xc0cde0, 1.45));
  const floor = new Mesh(new PlaneGeometry(2, 2), new ShadowMaterial({ opacity: dark ? 0.3 : 0.13 }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);
  const pieces: Group[] = [];
  const meshes: Mesh[] = [];
  const transparent = new Map<Mesh, MeshStandardMaterial>();
  let frame = 0;
  signal.addEventListener(
    'abort',
    () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      controls.dispose();
      for (const mesh of [...meshes, floor]) mesh.geometry.dispose();
      floor.material.dispose();
      back.dispose();
      backFace.dispose();
      underlay.dispose();
      for (const material of finishes) material.dispose();
      for (const material of transparent.values()) material.dispose();
      key.shadow.dispose();
      renderer.dispose();
    },
    { once: true },
  );
  function draw() {
    if (!frame && !signal.aborted)
      frame = requestAnimationFrame(() => {
        frame = 0;
        if (meshes[0].material === wire) {
          scene.overrideMaterial = underlay;
          renderer.render(scene, camera);
          scene.overrideMaterial = null;
          renderer.autoClear = false;
        } else if (meshes[0].material === jade) {
          back.setSize(canvas.width, canvas.height);
          scene.overrideMaterial = backFace;
          floor.visible = false;
          renderer.shadowMap.enabled = false;
          renderer.setRenderTarget(back);
          renderer.render(scene, camera);
          renderer.setRenderTarget(null);
          renderer.shadowMap.enabled = true;
          floor.visible = true;
          scene.overrideMaterial = null;
        }
        renderer.render(scene, camera);
        renderer.autoClear = true;
      });
  }
  const observer = new ResizeObserver(resize);
  for (const part of parts) {
    for (const [id, offset] of Object.entries(part.offsets)) {
      const mesh = model.getObjectByName(id);
      if (!(mesh instanceof Mesh)) throw new Error('Missing component ' + id);
      // Preserve transparent CAD materials so the piston stays visible inside the barrel.
      if (mesh.material.transparent) {
        transparent.set(mesh, mesh.material);
      } else {
        mesh.material.dispose();
        mesh.material = original;
      }
      mesh.castShadow = !mesh.material.transparent;
      mesh.receiveShadow = true;
      const group = new Group();
      group.name = id;
      group.userData = { id: part.id, offset: new Vector3(...offset).multiplyScalar(0.001) };
      group.add(mesh);
      scene.add(group);
      pieces.push(group);
      meshes.push(mesh);
    }
  }

  // Frame the robot from its resting pose even when it releases its payload.
  const restingBounds = new Box3();
  if (fixedFrame) for (const group of pieces) restingBounds.expandByObject(group);
  function resize() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h) return;
    const ratio = Math.min(devicePixelRatio, 1.75, 1800 / Math.max(w, h));
    if (canvas.width !== Math.floor(w * ratio) || canvas.height !== Math.floor(h * ratio)) {
      renderer.setPixelRatio(ratio);
      renderer.setSize(w, h, false);
    }
    // Leave room for the preset and zoom controls on small screens.
    const size = bounds.getSize(new Vector3());
    const radius = size.length() * (w < 540 ? 0.56 : 0.49);
    const x = radius * Math.max(1, w / h),
      y = radius * Math.max(1, h / w);
    Object.assign(camera, { left: -x, right: x, top: y, bottom: -y });
    camera.updateProjectionMatrix();
    draw();
  }
  function mark(buttons: HTMLButtonElement[], index: number) {
    buttons.forEach((button, i) => button.setAttribute('aria-pressed', String(index === i)));
  }
  function view(index: number) {
    const dir = [initialDirection, [-1, 0, 0], [0, 0, 1], [0, 1, 0.0001]][index];
    camera.position.set(dir[0], dir[1], dir[2]).normalize().add(controls.target);
    camera.zoom = 1;
    camera.updateProjectionMatrix();
    controls.update();
    mark(views, index);
    draw();
  }
  function look(index: number) {
    for (const mesh of meshes) {
      mesh.material = index === 0 ? (transparent.get(mesh) ?? original) : finishes[index];
      mesh.castShadow = !mesh.material.transparent;
    }
    renderer.shadowMap.enabled = index !== 2;
    floor.visible = index !== 2;
    mark(looks, index);
    draw();
  }

  function update() {
    const displacement = primary.valueAsNumber * (motion.name === 'arm' ? radians : 1),
      jaws = value('jaws') * radians;
    const spread = value('spread') / 100,
      cut = value('section'),
      light = value('light');
    sliders.forEach((s) => {
      const percent = s.name === 'section' || s.name === 'spread';
      const unit = s.name === 'travel' ? ' mm' : percent ? '%' : '°';
      const output = s.parentElement!.querySelector('output')!;
      const text = s.name === 'section' && !cut ? 'Off' : s.value + unit;
      if (output.textContent !== text) output.textContent = text;
    });
    const azimuth = ((light - 40) * Math.PI) / 180;
    key.position.set(0.6 * Math.sin(azimuth), 0.72, 0.6 * Math.cos(azimuth));
    bounds.makeEmpty();
    for (const group of pieces) {
      group.visible = !select.value || select.value === group.userData.id;
      if (!group.visible) continue;
      group.position.set(0, 0, 0);
      group.quaternion.identity();
      // Keep the entire stroke in frame, even with the syringe or drive isolated.
      if (motion.name === 'travel') {
        group.position.addScaledVector(group.userData.offset, spread);
        bounds.expandByObject(group);
        group.position.set(0, 0, 0);
      }
      pose(group, displacement, jaws);
      if (!group.visible) continue;
      group.position.addScaledVector(group.userData.offset, spread);
      if (motion.name !== 'travel') bounds.expandByObject(group);
    }
    if (fixedFrame && !select.value && !spread) bounds.copy(restingBounds);
    const center = bounds.getCenter(new Vector3());
    camera.position.add(center).sub(controls.target);
    controls.target.copy(center);
    controls.update();
    floor.position.y = bounds.min.y - 0.0004;
    section.constant =
      sectionFrom === 'front'
        ? -bounds.min.x - ((bounds.max.x - bounds.min.x) * cut) / 100
        : bounds.max.z - ((bounds.max.z - bounds.min.z) * cut) / 100;
    renderer.clippingPlanes = cut ? [section] : [];
    resize();
  }
  let animation = 0;
  let direction = 1;
  function pause() {
    cancelAnimationFrame(animation);
    animation = 0;
    if (play) {
      play.removeAttribute('data-playing');
      play.ariaLabel = play.title = 'Play motion';
    }
  }
  if (play) {
    signal.addEventListener('abort', pause, { once: true });
    primary.addEventListener('input', pause, { signal });
    play.addEventListener(
      'click',
      () => {
        if (animation) return pause();
        play.setAttribute('data-playing', '');
        play.ariaLabel = play.title = 'Pause motion';
        let last = performance.now();
        let position = primary.valueAsNumber;
        function advance(now: number) {
          // Use elapsed time for a smooth demonstration, independent of display refresh.
          const elapsed = Math.max(0, Math.min(now - last, 100));
          last = now;
          position = Math.max(0, Math.min(motion.max, position + direction * elapsed * 0.003));
          if (position === motion.max || position === 0) direction = position ? -1 : 1;
          primary.valueAsNumber = position;
          update();
          animation = requestAnimationFrame(advance);
        }
        animation = requestAnimationFrame(advance);
      },
      { signal },
    );
  }
  function focusPart() {
    form.querySelector('.description')!.textContent = select.selectedOptions[0].dataset.info!;
    const disabled = !!select.value && !motion.parts.includes(select.value);
    for (const slider of sliders)
      if (slider === primary || slider.name === 'jaws') slider.disabled = disabled;
    if (play) play.disabled = disabled;
    if (disabled) pause();
    camera.zoom = 1;
    update();
  }
  function reset() {
    pause();
    direction = 1;
    form.reset();
    focusPart();
    look(0);
    view(0);
  }
  function zoom(step: number) {
    camera.zoom = Math.max(controls.minZoom, Math.min(controls.maxZoom, camera.zoom * 1.22 ** step));
    camera.updateProjectionMatrix();
    draw();
  }
  controls.addEventListener('change', draw);
  controls.addEventListener('start', () => mark(views, -1));
  views.forEach((b, i) => b.addEventListener('click', () => view(i), { signal }));
  looks.forEach((b, i) => b.addEventListener('click', () => look(i), { signal }));
  dialog
    .querySelectorAll<HTMLButtonElement>('[data-zoom]')
    .forEach((b) => b.addEventListener('click', () => zoom(Number(b.dataset.zoom)), { signal }));
  dialog.querySelector('[data-reset]')!.addEventListener('click', reset, { signal });
  for (const slider of sliders) slider.addEventListener('input', update, { signal });
  select.addEventListener('change', focusPart, { signal });
  canvas.addEventListener(
    'keydown',
    (e) => {
      const orbit = new Spherical().setFromVector3(camera.position.clone().sub(controls.target));
      switch (e.key) {
        case 'ArrowLeft':
          orbit.theta -= 0.14;
          break;
        case 'ArrowRight':
          orbit.theta += 0.14;
          break;
        case 'ArrowUp':
          orbit.phi -= 0.14;
          break;
        case 'ArrowDown':
          orbit.phi += 0.14;
          break;
        case '+':
        case '=':
          zoom(1);
          break;
        case '-':
          zoom(-1);
          break;
        case 'Home':
          e.preventDefault();
          reset();
          return;
        default:
          return;
      }
      e.preventDefault();
      camera.position.setFromSpherical(orbit.makeSafe()).add(controls.target);
      mark(views, -1);
      controls.update();
    },
    { signal },
  );

  const ray = new Raycaster();
  const start = new Vector2();
  let pointer: number | null = null;
  canvas.addEventListener(
    'pointerdown',
    (e) => {
      pointer = e.isPrimary ? e.pointerId : null;
      start.set(e.clientX, e.clientY);
    },
    { signal },
  );
  canvas.addEventListener(
    'pointerup',
    (e) => {
      if (pointer !== e.pointerId || start.distanceTo(new Vector2(e.clientX, e.clientY)) > 4) return;
      const r = canvas.getBoundingClientRect();
      ray.setFromCamera(
        new Vector2(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2),
        camera,
      );
      const hit = ray
        .intersectObjects(
          meshes.filter((m) => m.parent?.visible),
          false,
        )
        .find((h) => !renderer.clippingPlanes.length || section.distanceToPoint(h.point) >= 0);
      select.value = select.value ? '' : (hit?.object.parent?.userData.id ?? '');
      focusPart();
    },
    { signal },
  );
  reset();
  observer.observe(canvas);
}
