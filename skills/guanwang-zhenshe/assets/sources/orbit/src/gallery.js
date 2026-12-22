import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import modelData from '../media/panel.glb';
import crane from '../media/crane.webp';
import harvest from '../media/harvest.webp';
import wake from '../media/wake.webp';
import canyon from '../media/canyon.webp';

// Dimensions from the calibrated Blender model, in metres.
const FW = 0.4163,
  FH = 0.3163,
  AW = 0.26897952,
  AH = 0.20173465;
const $ = (q) => document.querySelector(q);
const all = (q) => [...document.querySelectorAll(q)];
const screen = $('.cinema'),
  canvas = $('#object'),
  opening = $('.opening'),
  room = $('.room-info'),
  inspect = $('.inspect'),
  paper = $('.paper-text'),
  landscape = $('.landscape'),
  turn = $('.turn');
const rooms = all('.interior img'),
  thumbs = all('[data-room]'),
  options = all('[data-orbit]');
const quiet = matchMedia('(prefers-reduced-motion: reduce)');
const still = $('.still'),
  cast = $('.cast'),
  contact = $('.contact'),
  entrance = $('.entrance'),
  finale = $('.finale');
const names = ['In the studio', 'On the wall', 'A quiet corner'];
const clamp = (n, a = 0, b = 1) => Math.min(b, Math.max(a, n)),
  mix = (a, b, t) => a + (b - a) * t;
const part = (y, a, b) => clamp((y - a) / (b - a)),
  ease = (n) => n * n * (3 - 2 * n);
const radians = Math.PI / 180;
const texUrls = [crane, harvest, wake, canyon],
  centers = [0.602, 0.5, 0.435, 0.5];
let camera,
  scene,
  frame,
  art,
  renderer,
  key,
  sky,
  shadowLight,
  textures = [],
  material;
let w,
  h,
  small,
  portrait,
  scroll = 0,
  ready = false,
  dirty = true,
  current = -1,
  active = false;
let yaw = -31,
  pitch = 7,
  detail = 0,
  toYaw = -31,
  toPitch = 7,
  toDetail = 0,
  aimX = 0,
  aimY = 0,
  lightX = 0,
  lightY = 0;
const hideOrShow = (el, opacity) => {
  el.style.opacity = opacity;
  const live = quiet.matches || opacity > 0.65;
  if (el.inert === live) el.inert = !live;
  el.classList.toggle('active', live);
  el.style.visibility = opacity === 0 ? 'hidden' : 'inherit';
};
function resize() {
  w = screen.clientWidth;
  h = quiet.matches ? canvas.clientHeight : screen.clientHeight;
  portrait = w / h < 1.08;
  small = w < 901 || portrait;
  if (!w || !h) return;
  if (renderer) {
    renderer.setPixelRatio(Math.min(1.85, devicePixelRatio, 2200 / Math.max(w, h)));
    renderer.setSize(w, h, false);
  }
  dirty = true;
}
function move(y) {
  scroll = y;
  dirty = true;
}
function roomMix(y) {
  const a = step(y, 1.94, 2.44),
    b = step(y, 2.89, 3.38),
    c = step(y, 6.89, 7.65);
  return [1 - a, a - b, b - c, c];
}
const step = (n, a, b) => ease(part(n, a, b));
function project(layer, f, x, y, idx, t) {
  const iw = Math.max(w, (h * 16) / 9),
    ih = (iw * 9) / 16;
  const scale = f / FW;
  const imgWidth = (AH * scale * 16) / 9;
  const align = step(t, 0, 0.77);
  const displayW = mix(iw, imgWidth, align),
    displayH = (displayW * 9) / 16;
  const center = mix(
    0.5 * iw + (w - iw) * (idx === 0 ? (portrait ? 0.53 : 0.85) : 0.5),
    x + imgWidth * (0.5 - centers[idx]),
    align,
  );
  const top = mix(idx === 0 && portrait ? h * 0.365 : h / 2, y, align);
  const image = layer.firstElementChild;
  image.style.width = displayW + 'px';
  image.style.height = displayH + 'px';
  image.style.transform = 'translate3d(' + (center - displayW / 2) + 'px,' + (top - displayH / 2) + 'px,0)';
  const edge = step(t, 0, 0.77);
  const dx = mix(0, x - (AW * scale) / 2, edge),
    dy = mix(0, y - (AH * scale) / 2, edge);
  const right = mix(0, w - x - (AW * scale) / 2, edge),
    bottom = mix(0, h - y - (AH * scale) / 2, edge);
  layer.style.clipPath = 'inset(' + [dy, right, bottom, dx].map((v) => v + 'px').join(' ') + ')';
  layer.style.opacity = 1 - step(t, 0.8, 1);
  layer.style.visibility = t >= 1 ? 'hidden' : 'inherit';
}
function draw() {
  if (!w || !h) return;
  const y = quiet.matches ? 1.68 : scroll;
  const a = step(y, 0.1, 1.49),
    r = step(y, 1.94, 2.44),
    s = step(y, 2.89, 3.38),
    lift = step(y, 3.78, 4.85),
    macro = step(y, 5.61, 6.57),
    returning = step(y, 7.12, 7.97),
    through = step(y, 7.97, 9.19);
  const roomIndex = s > 0.5 ? 2 : r > 0.5 ? 1 : 0;
  const m = roomMix(y);
  const deskWidth = Math.min(w * 0.86, h * 0.73),
    wallWidth = Math.min(w * 0.87, h * 0.8);
  const onDesk = mix(1, 0, r);
  let f = mix(deskWidth, wallWidth, r) - Math.min(w, h) * 0.039 * s;
  const initial = Math.max((h * FW) / AH, (w * FW) / AW) * 1.05;
  f *= Math.pow(initial / deskWidth, 1 - a);
  const interactive = lift * (1 - macro);
  const close = macro * (1 - returning);
  const deskBase = h / 2 + Math.min(h * 0.31, Math.max(h, (w * 9) / 16) * 0.282);
  let x = w * 0.5,
    cy = mix(h * (0.47 - 0.02 * s), deskBase - ((f * FH) / FW) * 0.5, onDesk);
  cy = mix(h * 0.5, cy, step(y, 0.86, 1.48));
  if (quiet.matches) cy = h * 0.54;
  const viewWidth = Math.min(w * (portrait ? 0.88 : 0.55), h * (portrait ? 0.46 : 0.87));
  const dist = lift * (1 - returning);
  f = mix(f, viewWidth, dist);
  x = mix(x, w * (portrait ? 0.5 : 0.69), dist);
  cy = mix(cy, h * (portrait ? 0.63 : 0.496), dist);
  const zoom = close;
  // Push towards the upper-right mitre while keeping the text column free.
  const widthMacro = portrait ? w * 2.24 : w * 1.33;
  f = mix(f, widthMacro, zoom);
  x = mix(x, w * (portrait ? 0.9 : 0.556) - f * 0.46, zoom);
  cy = mix(cy, h * (portrait ? 0.57 : 0.24) + f * 0.335, zoom);
  // Manual inspection zooms to the opposite mitre, clear of the copy.
  const study = detail * interactive;
  f = mix(f, portrait ? w * 1.93 : w * 1.24, study);
  x = mix(x, w * (portrait ? 0.13 : 0.46) + f * 0.46, study);
  cy = mix(cy, h * (portrait ? 0.56 : 0.24) + f * 0.37, study);
  canvas.classList.toggle('macro', study > 0.08);
  inspect.classList.toggle('macro', study > 0.08);
  f = mix(f, Math.min(w * 0.84, h * 0.94), returning);
  x = mix(x, w * 0.5, returning);
  cy = mix(cy, h * 0.5, returning);
  f *= Math.pow(initial / Math.min(w * 0.84, h * 0.94), through);
  const rotY = mix(clamp(yaw + lightX * 5 * clamp(Math.abs(yaw) / 25), -78, 78) * interactive, -16, close);
  const rotX = mix((pitch - lightY * 3 * clamp(Math.abs(yaw) / 25)) * interactive, 8, close);
  const rotZ = -3 * interactive * clamp(Math.abs(yaw) / 31) + 4 * close;
  const height = (f * FH) / FW;
  active = interactive > 0.68 && !quiet.matches;
  if (y < 3.7 || y > 6.72) {
    yaw = toYaw = -31;
    pitch = toPitch = 7;
    toDetail = detail = 0;
    options.forEach((b) => b.removeAttribute('aria-pressed'));
  }
  if (current !== roomIndex) {
    current = roomIndex;
    room.querySelector('h2').textContent = names[current];
    thumbs.forEach((b, i) => b.setAttribute('aria-pressed', i === current));
  }
  rooms[1].style.opacity = r;
  rooms[2].style.opacity = s;
  $('.plinth').style.opacity = lift;
  const roomOpacity = step(y, 1.12, 1.47) * (1 - step(y, 3.74, 4.24));
  hideOrShow(opening, 1 - step(y, 0.01, 0.68));
  hideOrShow(room, roomOpacity);
  hideOrShow(inspect, step(y, 4.17, 4.81) * (1 - step(y, 5.6, 6.02)));
  hideOrShow(paper, step(y, 6.15, 6.54) * (1 - step(y, 7.12, 7.48)));
  hideOrShow(landscape, step(y, 8.93, 9.54) * (1 - step(y, 10.86, 11.83)));
  if (!quiet.matches) {
    opening.querySelector('.lead').style.translate = '0 ' + -8 * part(y, 0, 0.7) + 'vh';
    project(entrance, f, x, cy, 0, step(y, 0.06, 1.16));
    project(finale, f, x, cy, 3, 1 - step(y, 8.13, 9.1));
  }
  const shadowWidth = f * Math.max(0.1, Math.cos(rotY * radians));
  // The drop shadow rests on the desk, follows the wall, then separates as Form turns.
  const shadowOpacity = step(y, 0.98, 1.32) * (1 - step(y, 7.83, 8.56));
  const floatOffset = h * 0.047 * lift;
  Object.assign(cast.style, {
    width: shadowWidth + 'px',
    height: height + 'px',
    left: x + f * 0.03 + floatOffset + 'px',
    top: cy + h * 0.018 + floatOffset + 'px',
    opacity: shadowOpacity * (0.68 + 0.23 * r - 0.56 * lift),
    filter: 'blur(' + mix(4, 35, lift) + 'px)',
    rotate: rotZ + 'deg',
  });
  Object.assign(contact.style, {
    width: f * 1.16 + 'px',
    height: h * 0.048 + 'px',
    left: x + 'px',
    top: deskBase + 'px',
    opacity: shadowOpacity * onDesk,
  });
  const drawObject = quiet.matches || (y > 0.38 && y < 9.19);
  if (!ready) {
    const idx = m.indexOf(Math.max(...m));
    Object.assign(still.style, {
      width: f + 'px',
      left: x + 'px',
      top: cy + 'px',
      transform:
        'perspective(1300px) rotateY(' + rotY + 'deg) rotateX(' + rotX + 'deg) rotateZ(' + rotZ + 'deg)',
    });
    still.lastElementChild.style.backgroundImage =
      'url(media/' + ['crane', 'harvest', 'wake', 'canyon'][idx] + '.webp)';
    return;
  }
  canvas.style.visibility = drawObject ? 'inherit' : 'hidden';
  if (!drawObject) return;
  const px = f / FW;
  camera.left = -w / 2 / px;
  camera.right = -camera.left;
  camera.top = h / 2 / px;
  camera.bottom = -camera.top;
  camera.updateProjectionMatrix();
  frame.position.set((x - w / 2) / px, (h / 2 - cy) / px, 0);
  frame.rotation.set(rotX * radians, rotY * radians, rotZ * radians, 'YXZ');
  key.position.set(-1.7 + lightX * 0.85, 1.3 + lightY, 0.99);
  shadowLight.position.set(2.4, -0.2 + lightY * 0.7, 0.3 + lightX * 0.66);
  sky.intensity = 2.06 + lift * 0.15;
  const i = m.findIndex((v) => v > 0.00001);
  const j = Math.min(i + 1, 3);
  material.uniforms.first.value = textures[i];
  material.uniforms.second.value = textures[j];
  material.uniforms.centres.value.set(centers[i], centers[j]);
  material.uniforms.ratio.value = i === j ? 0 : m[j];
  material.uniforms.energy.value = 0.88 - 0.11 * s + 0.135 * lift - 0.0012 * Math.abs(rotY);
  renderer.render(scene, camera);
  turn.setAttribute('aria-valuenow', Math.round(yaw));
}
function frameLoop() {
  const amount =
    Math.abs(toYaw - yaw) +
    Math.abs(toPitch - pitch) +
    Math.abs(toDetail - detail) +
    Math.abs(aimX - lightX) +
    Math.abs(aimY - lightY);
  if (!dirty && (!active || amount < 0.001)) return;
  yaw = mix(yaw, toYaw, 0.18);
  pitch = mix(pitch, toPitch, 0.18);
  detail = mix(detail, toDetail, 0.108);
  lightX = mix(lightX, aimX, 0.095);
  lightY = mix(lightY, aimY, 0.095);
  dirty = false;
  draw();
}
async function start3D() {
  const context = canvas.getContext('webgl2', { alpha: true, antialias: true, powerPreference: 'low-power' });
  if (!context) throw Error('WebGL2 unavailable');
  renderer = new THREE.WebGLRenderer({ canvas, context, alpha: true, antialias: true });
  renderer.setClearColor(0, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.005, 12);
  camera.position.z = 2;
  scene = new THREE.Scene();
  sky = new THREE.HemisphereLight(0xfffdf7, 0xe2d8ca, 1.8);
  key = new THREE.DirectionalLight(0xfff7e8, 2.25);
  shadowLight = new THREE.DirectionalLight(0xffedce, 1.06);
  scene.add(sky, key, shadowLight);
  const loader = new THREE.TextureLoader();
  const [gltf, maps] = await Promise.all([
    new GLTFLoader().parseAsync(modelData.buffer, ''),
    Promise.all(texUrls.map((url) => loader.loadAsync(url))),
  ]);
  textures = maps;
  for (const tex of maps) {
    tex.flipY = false;
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
    tex.needsUpdate = true;
  }
  frame = gltf.scene;
  scene.add(frame);
  art = frame.getObjectByName('Artwork');
  // A full-width 16:9 master is cropped to the calibrated 4:3 aperture without stretching.
  material = new THREE.ShaderMaterial({
    uniforms: {
      first: { value: maps[0] },
      second: { value: maps[1] },
      centres: { value: new THREE.Vector2() },
      ratio: { value: 0 },
      energy: { value: 1 },
    },
    vertexShader:
      'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
    fragmentShader: `uniform sampler2D first,second;
 uniform vec2 centres;
 uniform float ratio,energy;
 varying vec2 v;
 void main(){
 vec3 a=texture2D(first,vec2((v.x-.5)*.75+centres.x,v.y)).rgb;
 vec3 b=texture2D(second,vec2((v.x-.5)*.75+centres.y,v.y)).rgb;
 vec2 edge=min(v,1.-v);
 float ao=.84+.16*smoothstep(0.,.012,min(edge.x,edge.y));
 float grain=fract(sin(dot(floor(v*vec2(1600.,1200.)),vec2(12.9898,78.233)))*43758.5453);
 gl_FragColor=vec4((mix(a,b,ratio)*(.98+grain*.035)+.004)*energy*ao,1.);
 #include <colorspace_fragment>
 }`,
  });
  art.material = material;
  resize();
  ready = true;
  dirty = true;
  frameLoop();
  screen.classList.add('ready-3d');
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    ready = false;
    screen.classList.remove('ready-3d');
    screen.classList.add('no-3d');
    dirty = true;
  });
  canvas.addEventListener('webglcontextrestored', () => {
    ready = true;
    screen.classList.add('ready-3d');
    screen.classList.remove('no-3d');
    dirty = true;
  });
}
let grab;
function setOrbit(angle, tilt, zoom, button) {
  toYaw = clamp(angle, -78, 78);
  toPitch = clamp(tilt, -32, 32);
  toDetail = zoom;
  options.forEach((b) => b.setAttribute('aria-pressed', b === button));
  dirty = true;
}
turn.addEventListener('pointerdown', (e) => {
  if (!e.isPrimary || e.button !== 0) return;
  grab = { id: e.pointerId, x: e.clientX, y: e.clientY, angle: yaw, tilt: pitch };
  turn.setPointerCapture(e.pointerId);
});
turn.addEventListener('pointermove', (e) => {
  if (!grab || grab.id !== e.pointerId) return;
  setOrbit(
    grab.angle + ((e.clientX - grab.x) * 220) / turn.clientWidth,
    grab.tilt + ((e.clientY - grab.y) * 90) / turn.clientHeight,
    0,
  );
});
turn.addEventListener('lostpointercapture', () => {
  grab = null;
});
turn.addEventListener('dblclick', () => setOrbit(-31, 7, 0));
turn.addEventListener('keydown', (e) => {
  if (!['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(e.key)) return;
  e.preventDefault();
  e.stopPropagation();
  setOrbit(e.key === 'Home' ? 0 : e.key === 'End' ? 78 : toYaw + (e.key === 'ArrowLeft' ? -8 : 8), 0, 0);
});
window.addEventListener(
  'pointermove',
  (e) => {
    if (!active || e.pointerType === 'touch') return;
    aimX = (e.clientX / w - 0.5) * 2;
    aimY = 1 - (e.clientY / h) * 2;
  },
  { passive: true },
);
options.forEach((b) =>
  b.addEventListener('click', () => {
    const view = b.dataset.orbit;
    aimX = aimY = 0;
    setOrbit(
      view === 'edge' ? 72 : view === 'close' ? -13 : 0,
      view === 'front' ? 0 : 6,
      view === 'close' ? 1 : 0,
      b,
    );
  }),
);
window.FormGallery = { move, resize };
resize();
window.gsap.ticker.add(frameLoop);
window.dispatchEvent(new Event('gallery-ready'));
start3D().catch((e) => {
  ready = false;
  screen.classList.add('no-3d');
  console.warn('Form is using the still image.', e.message);
  dirty = true;
});
