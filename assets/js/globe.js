// WRLD globe: the real Earth at night from NASA's maps (city lights, Blue Marble day side, real clouds), a thin sharp
// atmosphere line, an animated aurora over the Arctic, live trade lines with packets running between the exchanges,
// twinkling stars and the sun breaking over the edge. mode 'hero' = the cinematic sunrise; mode 'live' = the sun where
// it really is now, drag to turn the Earth, exchange pins.
import * as THREE from '../vendor/three.module.min.js';

const D2R = Math.PI / 180;
// geographic -> the sphere's local frame (matches THREE.SphereGeometry's UVs: lon 0 at +X, lon 90E at -Z, north +Y)
const loc = (lat, lon, r = 1) => new THREE.Vector3(Math.cos(lat * D2R) * Math.cos(lon * D2R) * r, Math.sin(lat * D2R) * r, -Math.cos(lat * D2R) * Math.sin(lon * D2R) * r);

const CITY = {
  NYC: [40.71, -74.0], LDN: [51.51, -0.13], FRA: [50.11, 8.68], PAR: [48.86, 2.35], ZRH: [47.37, 8.54], MIL: [45.46, 9.19],
  MAD: [40.42, -3.7], AMS: [52.37, 4.9], STO: [59.33, 18.07], WAW: [52.23, 21.01], IST: [41.01, 28.98], DXB: [25.2, 55.27],
  LOS: [6.52, 3.38], JNB: [-26.2, 28.05], BOM: [19.08, 72.88], TYO: [35.68, 139.69], SAO: [-23.55, -46.63], HKG: [22.32, 114.17],
  SGP: [1.35, 103.82], TOR: [43.65, -79.38], SYD: [-33.87, 151.21], SEL: [37.57, 126.98], SHA: [31.23, 121.47], CAI: [30.04, 31.24],
  RUH: [24.71, 46.68], MEX: [19.43, -99.13], CHI: [41.88, -87.63], LAX: [34.05, -118.24], SFO: [37.77, -122.42], LIS: [38.72, -9.14]};
const ROUTES = [['LDN', 'NYC'], ['FRA', 'TOR'], ['PAR', 'SAO'], ['FRA', 'DXB'], ['LDN', 'BOM'], ['ZRH', 'JNB'], ['STO', 'SEL'],
  ['LDN', 'FRA'], ['PAR', 'MIL'], ['WAW', 'IST'], ['MAD', 'LOS'], ['NYC', 'SAO'], ['NYC', 'LAX'], ['TYO', 'SYD'],
  ['HKG', 'SGP'], ['SHA', 'SEL'], ['BOM', 'DXB'], ['DXB', 'SGP'], ['LDN', 'CAI'], ['CHI', 'LDN'], ['LIS', 'NYC'], ['IST', 'RUH'], ['AMS', 'STO'], ['MIL', 'CAI']];

function starTex() {
  // the sun as a camera sees it: a small hot core and six thin spikes, no halo
  const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d');
  g.translate(256, 256); g.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 6; i++) {
    g.save(); g.rotate(Math.PI / 2 + i * Math.PI / 3);
    const gr = g.createLinearGradient(0, 0, 250, 0); gr.addColorStop(0, 'rgba(255,255,255,.95)'); gr.addColorStop(.25, 'rgba(220,240,255,.45)'); gr.addColorStop(1, 'rgba(200,235,255,0)');
    g.fillStyle = gr; g.beginPath(); g.moveTo(0, -2.2); g.lineTo(250, -.4); g.lineTo(250, .4); g.lineTo(0, 2.2); g.closePath(); g.fill(); g.restore();
  }
  const core = g.createRadialGradient(0, 0, 0, 0, 0, 16); core.addColorStop(0, 'rgba(255,255,255,1)'); core.addColorStop(.55, 'rgba(255,250,235,1)'); core.addColorStop(1, 'rgba(255,240,210,0)');
  g.fillStyle = core; g.beginPath(); g.arc(0, 0, 16, 0, Math.PI * 2); g.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function dotTex() {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 30); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.35, 'rgba(255,255,255,.9)'); r.addColorStop(.55, 'rgba(255,255,255,.25)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c);
}

const EARTH_VS = `
varying vec2 vUv; varying vec3 vN; varying vec3 vW;
void main(){ vUv = uv; vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position,1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const EARTH_FS = `
uniform sampler2D dayMap, lightsMap, cloudMap, waterMap; uniform vec3 sunDir, moonDir; uniform float t, cloudShift, lightsGain, moon, glintPow, glint;
varying vec2 vUv; varying vec3 vN; varying vec3 vW;
void main(){
  vec3 n = normalize(vN); vec3 v = normalize(cameraPosition - vW);
  float mu = dot(n, sunDir);
  float day = smoothstep(-.06, .14, mu);
  vec3 alb = pow(texture2D(dayMap, vUv).rgb, vec3(2.2));
  float cl = texture2D(cloudMap, vUv + vec2(cloudShift, 0.)).r; cl = smoothstep(.18, .85, cl);
  float wat = texture2D(waterMap, vUv).r;
  vec3 lights = pow(texture2D(lightsMap, vUv).rgb, vec3(2.0)) * lightsGain;
  // day side: ground under clouds, ocean glint, sunset colour along the terminator
  vec3 tw = mix(vec3(1.,.42,.16), vec3(1.), smoothstep(0., .35, mu));
  vec3 ground = alb * max(mu, 0.) * 1.9 * tw;
  vec3 h = normalize(sunDir + v); float spec = pow(max(dot(n, h), 0.), glintPow) * wat * glint * step(0., mu);
  vec3 cloudC = vec3(.95) * clamp((mu + .03) / 1.03, 0., 1.) * 1.7 * tw;
  vec3 col = mix(ground + spec, cloudC, cl);
  // night side: moonlight on cloud tops and land, city lights under thin cloud
  float mm = max(dot(n, moonDir), 0.);
  vec3 moonC = vec3(.42,.72,1.) * moon * mm;
  col += (alb * .55 + cl * .9) * moonC * (1. - day);
  col += lights * (1. - day) * (1. - cl * .8);
  // a thin crisp rim of atmosphere on the disc edge, brightest toward the sun
  float fr = 1. - max(dot(n, v), 0.);
  float sunSide = smoothstep(-.35, .25, mu);
  col += vec3(.30,.78,1.) * pow(fr, 12.) * (.18 + 1.0 * sunSide);
  col = col / (1. + col * .55);
  gl_FragColor = vec4(pow(col, vec3(1./2.2)), 1.);
}`;
const ATMO_FS = `
uniform vec3 sunDir; varying vec3 vN; varying vec3 vW;
void main(){
  // brightness from the ray's closest approach to the Earth: a thin line right on the limb, fading outward
  vec3 dir = normalize(vW - cameraPosition); vec3 c = -cameraPosition;
  float tca = dot(c, dir); float b = sqrt(max(dot(c, c) - tca * tca, 0.)); float h = b - 1.;
  if (h < 0.) discard;
  float line = exp(-h / .0028) * .8;
  vec3 n = normalize(vN); float mu = dot(n, sunDir);
  float sunSide = smoothstep(-.55, .2, mu);
  float toward = pow(max(dot(dir, sunDir), 0.), 8.);
  vec3 col = vec3(.30,.78,1.) * (.22 + 1.3 * sunSide) + vec3(1.,.55,.22) * toward * 1.2;
  gl_FragColor = vec4(col * line, 1.);
}`;
const AUR_VS = `
attribute float ang; attribute float hgt; varying float vA; varying float vH; varying vec3 vW;
void main(){ vA = ang; vH = hgt; vec4 w = modelMatrix * vec4(position,1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const AUR_FS = `
uniform float t; uniform vec3 sunDir; varying float vA; varying float vH; varying vec3 vW;
float h1(float x){ return fract(sin(x * 127.1) * 43758.5453); }
float n1(float x){ float i = floor(x), f = fract(x); f = f*f*(3.-2.*f); return mix(h1(i), h1(i+1.), f); }
void main(){
  float a = vA * 6.2831853;
  float rays = .35 + .65 * pow(n1(a * 140. + t * .6) * .6 + n1(a * 47. - t * .35) * .4, 1.6);
  float env = .25 + .75 * n1(a * 6. + t * .05);
  float base = smoothstep(0., .08, vH) * exp(-vH * 3.1);
  vec3 c = mix(vec3(.2,1.,.68), vec3(.66,.36,1.), smoothstep(.15, .85, vH));
  float night = smoothstep(.12, -.12, dot(normalize(vW), sunDir));
  float k = base * rays * env * night;
  gl_FragColor = vec4(c * k * 1.25, 1.);
}`;
const STAR_VS = `
attribute float sz; attribute float ph; uniform float t; varying float vT;
void main(){ vT = .6 + .4 * sin(t * (1.2 + ph * 2.) + ph * 40.); vec4 mv = modelViewMatrix * vec4(position,1.); gl_PointSize = sz; gl_Position = projectionMatrix * mv; }`;
const STAR_FS = `
varying float vT; void main(){ vec2 p = gl_PointCoord - .5; float d = length(p); float a = smoothstep(.5, .1, d); gl_FragColor = vec4(vec3(.85,.93,1.) * a * vT, 1.); }`;

export function createGlobe(canvas, opts = {}) {
  const mode = opts.mode || 'hero';
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
  renderer.setClearColor(0x020d10, 1);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(28, 1, .05, 400);
  const manager = new THREE.LoadingManager();
  manager.onProgress = (u, a, b) => { opts.onProgress && opts.onProgress(a / b); };
  manager.onLoad = () => { try { renderer.compile(scene, camera); } catch (e) {} opts.onReady && opts.onReady(); };
  const loader = new THREE.TextureLoader(manager);
  const base = opts.base || 'assets/img/';
  const tex = (f, srgb) => { const t = loader.load(base + f); t.anisotropy = 8; if (srgb) t.colorSpace = THREE.NoColorSpace; return t; };
  const dayMap = tex('day-2k.jpg'), lightsMap = tex(opts.hiLights === false ? 'lights-2k.jpg' : 'lights-4k.jpg'), cloudMap = tex('clouds-2k.jpg'), waterMap = tex('water-1k.png');
  [cloudMap].forEach(t => { t.wrapS = THREE.RepeatWrapping; });

  const tilt = new THREE.Group(), spin = new THREE.Group();
  scene.add(tilt); tilt.add(spin);
  const sunDir = new THREE.Vector3(), moonDir = new THREE.Vector3(0, 0, 1);
  const uE = { dayMap: { value: dayMap }, lightsMap: { value: lightsMap }, cloudMap: { value: cloudMap }, waterMap: { value: waterMap }, sunDir: { value: sunDir }, moonDir: { value: moonDir },
    t: { value: 0 }, cloudShift: { value: 0 }, lightsGain: { value: mode === 'hero' ? 4.8 : 3.4 }, moon: { value: mode === 'hero' ? .05 : .04 },
    glintPow: { value: mode === 'hero' ? 260 : 2600 }, glint: { value: mode === 'hero' ? 2.5 : .7 } };
  const earth = new THREE.Mesh(new THREE.SphereGeometry(1, 160, 110), new THREE.ShaderMaterial({ uniforms: uE, vertexShader: EARTH_VS, fragmentShader: EARTH_FS }));
  spin.add(earth);
  const atmo = new THREE.Mesh(new THREE.SphereGeometry(1.018, 128, 90), new THREE.ShaderMaterial({ uniforms: { sunDir: { value: sunDir } }, vertexShader: EARTH_VS.replace('vUv = uv; ', ''), fragmentShader: ATMO_FS,
    side: THREE.BackSide, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }));
  tilt.add(atmo);

  // aurora: a curtain round the geomagnetic north pole, rays drifting
  const uA = { t: { value: 0 }, sunDir: { value: sunDir } };
  {
    const pole = loc(80.7, -72.7).normalize(); const e1 = new THREE.Vector3(0, 1, 0).cross(pole).normalize(); if (e1.lengthSq() < .1) e1.set(1, 0, 0); const e2 = pole.clone().cross(e1).normalize();
    const N = 360, M = 14, pos = [], ang = [], hgt = [], idx = [];
    for (let i = 0; i <= N; i++) {
      const a = i / N, th = (20.5 + 2.4 * Math.sin(a * Math.PI * 2 * 3 + 1.3) + 1.1 * Math.sin(a * Math.PI * 2 * 7 + .4)) * D2R;
      const dir = pole.clone().multiplyScalar(Math.cos(th)).add(e1.clone().multiplyScalar(Math.sin(th) * Math.cos(a * Math.PI * 2))).add(e2.clone().multiplyScalar(Math.sin(th) * Math.sin(a * Math.PI * 2)));
      for (let j = 0; j <= M; j++) { const h = j / M; const r = 1.012 + h * .07; pos.push(dir.x * r, dir.y * r, dir.z * r); ang.push(a); hgt.push(h); }
    }
    for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const a = i * (M + 1) + j, b = a + M + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('ang', new THREE.Float32BufferAttribute(ang, 1)); g.setAttribute('hgt', new THREE.Float32BufferAttribute(hgt, 1)); g.setIndex(idx);
    const aur = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: uA, vertexShader: AUR_VS, fragmentShader: AUR_FS, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }));
    spin.add(aur);
  }

  // trade lines between the exchanges, and packets running along them
  const arcs = [];
  const lineMat = new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  ROUTES.forEach(([a, b], i) => {
    const A = loc(...CITY[a]).normalize(), B = loc(...CITY[b]).normalize(), om = A.angleTo(B), n = 140, pts = [], cols = [];
    const hmax = .015 + .07 * Math.min(1, om / (Math.PI / 2));
    for (let k = 0; k <= n; k++) {
      const t = k / n, s = Math.sin(om);
      const p = A.clone().multiplyScalar(Math.sin((1 - t) * om) / s).add(B.clone().multiplyScalar(Math.sin(t * om) / s)).multiplyScalar(1.003 + hmax * Math.sin(Math.PI * t));
      pts.push(p); const f = .10 + .30 * Math.sin(Math.PI * t); cols.push(.42 * f, .86 * f, 1 * f);
    }
    const g = new THREE.BufferGeometry().setFromPoints(pts); g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    spin.add(new THREE.Line(g, lineMat));
    arcs.push({ pts, speed: .07 + (i % 5) * .018, phase: (i * .37) % 1 });
  });
  const TAIL = 9, packets = arcs.length * 2 * TAIL;
  const pg = new THREE.BufferGeometry(); const ppos = new Float32Array(packets * 3), pcol = new Float32Array(packets * 3);
  pg.setAttribute('position', new THREE.BufferAttribute(ppos, 3)); pg.setAttribute('color', new THREE.BufferAttribute(pcol, 3));
  const pts = new THREE.Points(pg, new THREE.PointsMaterial({ size: mode === 'hero' ? 5.5 : 4.5, map: dotTex(), vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: false }));
  spin.add(pts);

  // HTML labels pinned to places on the Earth: [{lat, lon, el}]
  const labels = (opts.labels || []).map(L => ({ ...L, p: loc(L.lat, L.lon, 1.004), o: -1 }));
  // a flight path between stops (gold), drawn leg by leg
  const legs = []; let pathX = 0, hiK = null;
  const headPos = new Float32Array(3);
  const head = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(headPos, 3)),
    new THREE.PointsMaterial({ size: 13, map: dotTex(), color: 0xffe2a8, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: false }));
  head.visible = false; head.renderOrder = 6; spin.add(head);
  // exchange pins (live mode)
  const pins = [];
  if (opts.exchanges) {
    const pinMat = new THREE.SpriteMaterial({ map: dotTex(), color: 0x85a9b3, depthTest: true, transparent: true });
    opts.exchanges.forEach(e => {
      const s = new THREE.Sprite(pinMat.clone()); s.position.copy(loc(e.lat, e.lon, 1.006)); s.scale.set(.028, .028, 1); spin.add(s);
      const ring = new THREE.Sprite(new THREE.SpriteMaterial({ map: ringTex(), color: 0x6ff0b5, transparent: true, depthTest: true, depthWrite: false }));
      ring.position.copy(s.position); ring.scale.set(.05, .05, 1); spin.add(ring);
      pins.push({ e, s, ring });
    });
  }
  function ringTex() { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); g.strokeStyle = '#fff'; g.lineWidth = 3; g.beginPath(); g.arc(32, 32, 26, 0, Math.PI * 2); g.stroke(); return new THREE.CanvasTexture(c); }

  // stars
  {
    const N = mode === 'hero' ? 2600 : 2000, p = new Float32Array(N * 3), sz = new Float32Array(N), ph = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      const u = Math.random() * 2 - 1, a = Math.random() * Math.PI * 2, r = 80;
      p[i * 3] = Math.sqrt(1 - u * u) * Math.cos(a) * r; p[i * 3 + 1] = u * r; p[i * 3 + 2] = Math.sqrt(1 - u * u) * Math.sin(a) * r;
      sz[i] = Math.min(3.6, .8 + Math.pow(Math.random(), 7) * 4.2) * (window.devicePixelRatio > 1 ? 1.4 : 1); ph[i] = Math.random();
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('sz', new THREE.BufferAttribute(sz, 1)); g.setAttribute('ph', new THREE.BufferAttribute(ph, 1));
    const uS = { t: { value: 0 } };
    scene.add(new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: uS, vertexShader: STAR_VS, fragmentShader: STAR_FS, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false })));
    scene.userData.uS = uS;
  }
  // the sun
  const sunSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: starTex(), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, depthTest: false, sizeAttenuation: false }));
  sunSprite.renderOrder = 10; scene.add(sunSprite);

  // ---------- composition: named shots the camera glides between ----------
  let W = 1, H = 1, D = 3.4, dist = 3.4, cx = .5, cy = .5, Rfrac = .6, sunA = 132;
  const roll0 = (mode === 'hero' ? -30 : 0) * D2R;
  // lk: 0 = the cinematic sunrise (sun just behind the limb), 1 = the sun where it really is right now
  let lk = mode === 'live' ? 1 : 0, lkT = null, drift = 0;
  let lat0 = opts.lat0 != null ? opts.lat0 : mode === 'hero' ? 22 : 18, lon0 = opts.lon0 != null ? opts.lon0 : mode === 'hero' ? 16 : 10;
  let yaw = 0, pitch = 0, tYaw = 0, tPitch = 0;
  const SHOTS = {
    deep: m => m ? { cx: .5, cy: .56, R: .07, sa: 92 } : { cx: .5, cy: .58, R: .10, sa: 92 },
    gate: m => m ? { cx: .5, cy: 1.06, R: .44, sa: 90 } : { cx: .5, cy: 1.40, R: .90, sa: 90 },
    term: m => m ? { cx: .5, cy: .25, R: Math.min(.17, .40 * W / H), sa: 132 } : { cx: .5, cy: .53, R: .27, sa: 132 },
    rise: m => m ? { cx: .5, cy: 1.02, R: .42, sa: 100 } : { cx: .5, cy: 1.42, R: .92, sa: 106 },
    hero: m => m ? { cx: .5, cy: .29, R: Math.min(.21, .43 * W / H), sa: 132 } : { cx: .745, cy: 1.0, R: Math.min(.64, .36 * W / H), sa: 132 },
    live: m => m ? { cx: .5, cy: .33, R: Math.min(.22, .44 * W / H), sa: 132 } : { cx: .6, cy: .5, R: .36, sa: 132 },
  };
  let shotName = mode === 'hero' ? (opts.startShot || 'hero') : 'live', tw = null;
  const ease = k => k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
  function apply(c) {
    cx = c.cx; cy = c.cy; Rfrac = c.R; sunA = c.sa;
    const q = 2 * Rfrac * Math.tan(camera.fov * D2R / 2); D = 1 / Math.sin(Math.atan(q)); dist = D;
    camera.aspect = W / H; camera.setViewOffset(W, H, (.5 - cx) * W, (.5 - cy) * H, W, H); camera.updateProjectionMatrix();
  }
  function layout() {
    W = canvas.clientWidth || innerWidth; H = canvas.clientHeight || innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, W < 700 ? 1.5 : 1.75);
    renderer.setPixelRatio(dpr); renderer.setSize(W, H, false);
    if (shotName === 'custom') apply({ cx, cy, R: Rfrac, sa: sunA });
    else if (tw) tw.to = SHOTS[shotName](W < 820); else apply(SHOTS[shotName](W < 820));
  }
  function setShot(name, ms) {
    shotName = name; const to = SHOTS[name](W < 820);
    if (!ms) { tw = null; apply(to); return; }
    tw = { from: { cx, cy, R: Rfrac, sa: sunA }, to, t0: performance.now(), ms };
  }
  // the sun: just behind the limb as seen from the camera, at the shot's angle
  const _hs = new THREE.Vector3(), _ls = new THREE.Vector3(), _hm = new THREE.Vector3(), _m4 = new THREE.Matrix4();
  function slerpTo(out, a, b, k) {
    const d = Math.max(-1, Math.min(1, a.dot(b))), om = Math.acos(d);
    if (om < 1e-3) return out.copy(b);
    if (Math.PI - om < 1e-2) return out.copy(k < .5 ? a : b);
    const s = Math.sin(om); return out.copy(a).multiplyScalar(Math.sin((1 - k) * om) / s).addScaledVector(b, Math.sin(k * om) / s).normalize();
  }
  function placeSun() {
    if (lk < 1) {   // the sunrise: just behind the limb as seen from the camera, at the shot's angle
      const ang = sunA * D2R, offA = Math.asin(Math.min(1, 1 / D)) + .4 * D2R;
      _hs.set(Math.cos(ang) * Math.sin(offA), Math.sin(ang) * Math.sin(offA), -Math.cos(offA)).normalize();
      _hm.set(.3, .22, .92).normalize();
    }
    if (lk > 0) {   // the real subsolar point, carried by the spinning Earth
      const s = opts.sunNow ? opts.sunNow() : { lat: 0, lon: 0 };
      spin.updateMatrixWorld(); _ls.copy(loc(s.lat, s.lon).normalize()).applyMatrix4(_m4.extractRotation(spin.matrixWorld)).normalize();
    }
    if (lk <= 0) { sunDir.copy(_hs); moonDir.copy(_hm); }
    else if (lk >= 1) { sunDir.copy(_ls); moonDir.copy(_ls).multiplyScalar(-1); }
    else { slerpTo(sunDir, _hs, _ls, lk); slerpTo(moonDir, _hm, _ls.clone().multiplyScalar(-1), lk); }
    sunSprite.position.copy(sunDir).multiplyScalar(60);
    const s = (W < 820 ? .2 : .24) * (shotName === 'hero' && !tw ? 1 : 1.25); sunSprite.scale.set(s, s, 1);
    sunSprite.visible = lk < .999; sunSprite.material.opacity = Math.max(0, 1 - lk * 1.6);
    uE.lightsGain.value = 4.8 + (3.4 - 4.8) * lk; uE.moon.value = .05 - .01 * lk;
    uE.glintPow.value = 260 * Math.pow(10, lk); uE.glint.value = 2.5 - 1.8 * lk;
  }
  let spinA = 0, last = performance.now(), running = true, raf = 0;

  // drag to turn (live mode)
  let drag = null, velYaw = 0, autoSpin = mode === 'hero' ? .012 : .0;
  if (mode === 'live' && !opts.noDrag) {
    canvas.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY }; canvas.setPointerCapture(e.pointerId); velYaw = 0; focus = null; });
    canvas.addEventListener('pointermove', e => { if (!drag) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag = { x: e.clientX, y: e.clientY }; lon0 -= dx * .25; lat0 = Math.max(-70, Math.min(70, lat0 + dy * .25)); velYaw = -dx * .25; });
    const up = () => { drag = null; }; canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
  } else if (mode !== 'live') {
    addEventListener('pointermove', e => { tYaw = (e.clientX / innerWidth - .5) * 4; tPitch = (e.clientY / innerHeight - .5) * 2.4; }, { passive: true });
  }
  let focus = null;
  function frame(now) {
    raf = requestAnimationFrame(frame);
    if (!running) return;
    const dt = Math.min(.05, (now - last) / 1000); last = now; const t = now / 1000;
    if (tw) {
      const k = Math.min(1, (now - tw.t0) / tw.ms), e = ease(k), f = tw.from, g2 = tw.to;
      apply({ cx: f.cx + (g2.cx - f.cx) * e, cy: f.cy + (g2.cy - f.cy) * e, R: f.R * Math.pow(g2.R / f.R, e), sa: f.sa + (g2.sa - f.sa) * e });
      if (k >= 1) { tw = null; opts.onShot && opts.onShot(shotName); }
    }
    if (lkT) { const k = Math.min(1, (now - lkT.t0) / lkT.ms); lk = lkT.from + (1 - lkT.from) * ease(k); if (k >= 1) { lk = 1; lkT = null; } }
    if (!drag && Math.abs(velYaw) > .001) { lon0 += velYaw; velYaw *= .92; }
    if (focus) { const fk = 1 - Math.pow(1 - .08, dt * 60); lon0 += (focus.lon - lon0) * fk; lat0 += (focus.lat - lat0) * fk; if (Math.abs(focus.lon - lon0) < .05 && Math.abs(focus.lat - lat0) < .05) focus = null; }
    else if (!drag && drift) lon0 += drift * dt * lk;
    spinA += autoSpin * dt * (1 - lk);
    yaw += (tYaw * (1 - lk) - yaw) * .04; pitch += (tPitch * (1 - lk) - pitch) * .04;
    camera.position.set(0, 0, dist); camera.lookAt(0, 0, 0);
    tilt.rotation.set((lat0 + pitch) * D2R, 0, roll0 * (1 - lk)); spin.rotation.set(0, -(90 + lon0 + yaw) * D2R + spinA, 0);
    tilt.updateMatrixWorld(true); placeSun();
    uE.t.value = t; uE.cloudShift.value = t * .0012; uA.t.value = t; scene.userData.uS.t.value = t;
    // packets
    let j = 0;
    arcs.forEach(a => {
      for (let k = 0; k < 2; k++) {
        const h = (a.phase + k * .5 + t * a.speed) % 1;
        for (let q = 0; q < TAIL; q++) {
          const tt = h - q * .011; const ok = tt >= 0; const idx = Math.max(0, Math.min(a.pts.length - 1, Math.round(tt * (a.pts.length - 1)))); const p = a.pts[idx];
          ppos[j * 3] = p.x; ppos[j * 3 + 1] = p.y; ppos[j * 3 + 2] = p.z;
          const f = ok ? (q === 0 ? 1 : .5 * Math.pow(1 - q / TAIL, 1.6)) * Math.min(1, Math.sin(Math.PI * Math.max(0, tt)) * 3) : 0;
          pcol[j * 3] = .8 * f; pcol[j * 3 + 1] = .97 * f; pcol[j * 3 + 2] = 1 * f; j++;
        }
      }
    });
    pg.attributes.position.needsUpdate = true; pg.attributes.color.needsUpdate = true;
    // pins
    const pv = Math.max(0, Math.min(1, (lk - .55) / .45));
    pins.forEach(p => {
      p.s.visible = pv > 0; p.s.material.opacity = pv;
      const st = !!(opts.isOpen && opts.isOpen(p.e)) && pv > 0, hi = !!hiK && p.e.k === hiK && pv > 0;
      p.s.material.color.set(hi ? 0xf2c879 : st ? 0x6ff0b5 : 0x85a9b3); p.ring.visible = st || hi;
      const ds = hi ? .05 : .028; p.s.scale.set(ds, ds, 1);
      p.ring.material.color.set(hi ? 0xf2c879 : 0x6ff0b5);
      if (st || hi) { const k = (t * (hi ? .8 : .6) + p.e.lon * .01) % 1; const s = (hi ? .05 : .03) + k * (hi ? .13 : .07); p.ring.scale.set(s, s, 1); p.ring.material.opacity = (1 - k) * .9 * pv; }
    });
    // flight path: finished legs dim, the current leg drawn up to its progress, a bright head
    if (legs.length) {
      const x = Math.max(0, Math.min(legs.length, pathX)), cur = Math.floor(x), fr = x - cur;
      legs.forEach((L, i) => {
        if (i < cur) { L.line.visible = L.dots.visible = true; L.line.geometry.setDrawRange(0, L.n); L.dots.geometry.setDrawRange(0, L.nd); L.line.material.opacity = .35; L.dots.material.opacity = .55; }
        else if (i === cur && fr > 0) { L.line.visible = L.dots.visible = true; L.line.geometry.setDrawRange(0, Math.max(2, Math.round(fr * L.n))); L.dots.geometry.setDrawRange(0, Math.ceil(fr * L.nd)); L.line.material.opacity = .6; L.dots.material.opacity = 1; }
        else L.line.visible = L.dots.visible = false;
      });
      const L = legs[Math.min(cur, legs.length - 1)];
      if (cur < legs.length && fr > 0 && fr < 1) { const q = L.pts[Math.round(fr * (L.n - 1))]; headPos[0] = q.x; headPos[1] = q.y; headPos[2] = q.z; head.geometry.attributes.position.needsUpdate = true; head.visible = true; }
      else head.visible = false;
    }
    renderer.render(scene, camera);
    if (labels.length) placeLabels();
  }
  const _v = new THREE.Vector3(), _c = new THREE.Vector3();
  function placeLabels() {
    _c.copy(camera.position); const cl = _c.length();
    for (const L of labels) {
      _v.copy(L.p).applyMatrix4(spin.matrixWorld);
      const f = (_v.dot(_c) / cl - 1 / cl) / (1 - 1 / cl);   // 0 at the limb, 1 facing the camera
      _v.project(camera);
      const x = (_v.x + 1) / 2 * W, y = (1 - _v.y) / 2 * H;
      let o = Math.max(0, Math.min(1, (f - .06) / .18));
      if (o > 0 && opts.labelFilter && !opts.labelFilter(x, y, W, H, L)) o = 0;
      if (x < -40 || y < -40 || x > W + 40 || y > H + 40) o = 0;
      if (o !== L.o) { L.el.style.opacity = o.toFixed(3); L.o = o; L.el.classList.toggle('vis', o > .5); }
      if (o > 0) L.el.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0)`;
    }
  }
  layout(); addEventListener('resize', layout);
  raf = requestAnimationFrame(frame);
  // pause off-screen and in background tabs
  const io = new IntersectionObserver(es => { running = es[0].isIntersecting && !document.hidden; if (running) last = performance.now(); });
  io.observe(canvas);
  document.addEventListener('visibilitychange', () => { running = !document.hidden; last = performance.now(); });
  return {
    shot: setShot,
    focus(lat, lon) {
      lat = Math.max(-60, Math.min(60, lat));
      lon = lon0 + ((((lon - lon0) % 360) + 540) % 360 - 180);   // the short way round
      focus = { lat, lon };
    },
    // from the sunrise to the sun where it is right now, over ms
    toLive(ms = 2400) { lon0 -= spinA / D2R; spinA = 0; lkT = { t0: performance.now(), ms, from: lk }; },
    drift(v) { drift = v; },
    // jump the view (no easing) — for scroll-driven flights
    view(lat, lon, k = 1) { lat = Math.max(-60, Math.min(60, lat)); lat0 += (lat - lat0) * k; lon0 += (lon - lon0) * k; focus = null; },
    frame(c) { shotName = 'custom'; tw = null; apply({ cx: c.cx, cy: c.cy, R: c.R, sa: sunA }); },
    highlight(k) { hiK = k; },
    path(stops) {
      legs.forEach(L => { spin.remove(L.line); spin.remove(L.dots); L.line.geometry.dispose(); L.dots.geometry.dispose(); }); legs.length = 0;
      for (let i = 0; i < stops.length - 1; i++) {
        const A = loc(stops[i].lat, stops[i].lon).normalize(), B = loc(stops[i + 1].lat, stops[i + 1].lon).normalize(), om = A.angleTo(B), n = 220, pts = [];
        const hmax = .02 + .11 * Math.min(1, om / (Math.PI / 2));
        for (let k = 0; k <= n; k++) {
          const t = k / n, s = Math.sin(om);
          pts.push(A.clone().multiplyScalar(Math.sin((1 - t) * om) / s).add(B.clone().multiplyScalar(Math.sin(t * om) / s)).multiplyScalar(1.004 + hmax * Math.sin(Math.PI * t)));
        }
        const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: 0xf2c879, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false }));
        line.visible = false; line.renderOrder = 5; spin.add(line);
        const dp = pts.filter((_, k) => k % 4 === 0);
        const dots = new THREE.Points(new THREE.BufferGeometry().setFromPoints(dp), new THREE.PointsMaterial({ size: 3.4, map: dotTex(), color: 0xf6d595, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: false }));
        dots.visible = false; dots.renderOrder = 5; spin.add(dots);
        legs.push({ line, dots, nd: dp.length, pts, n: pts.length });
      }
    },
    progress(x) { pathX = x; },

  };
}
