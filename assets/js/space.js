// The home page sky. A starfield you drift through (it arrives out of warp on load and jumps back to warp when you
// press Enter), a wireframe planet turning under the horizon with lights on its surface, trade arcs flying between
// those lights, satellites on orbits that rise over the horizon, constellations that draw themselves, meteors and
// rising dust. One 2D canvas, crisp lines, no glow. Still under reduced motion.
(function () {
  const c = document.getElementById('stars'); if (!c) return;
  const g = c.getContext('2d'), RM = matchMedia('(prefers-reduced-motion: reduce)').matches, TAU = Math.PI * 2;
  let W = 0, H = 0, cx = 0, cy = 0, F = 1, stars = [], dust = [], arcs = [], mets = [], cons = [];
  let mx = 0, my = 0, tx = 0, ty = 0, warp = RM ? 0 : 1, warpTo = 0, last = performance.now();
  let nextArc = 0, nextMet = performance.now() + 2400, nextCon = performance.now() + 2600;
  // the planet: unit sphere, pole tipped away from you so only a band of the northern half shows above the fold
  let PR = 0, PY0 = 0, PX = 0, PY = 0, spin = 0, rise = RM ? 1 : 0;
  const TILT = -0.62, cT = Math.cos(TILT), sT = Math.sin(TILT), o = [0, 0, 0], o2 = [0, 0, 0];
  const rnd = (a, b) => a + Math.random() * (b - a);
  const LO = Math.sin(10 * Math.PI / 180), HI = Math.sin(60 * Math.PI / 180);
  const lights = Array.from({ length: 380 }, (_, i) => ({ la: Math.asin(rnd(LO, HI)), lo: rnd(0, TAU), p: rnd(0, TAU), gold: i % 9 === 0 }));
  // satellite orbits, set in view space so they climb out from behind the planet, arc over the horizon and come down in front
  const ORB = [{ r: 1.07, psi: 1.0, roll: .06, sp: .085, th: -.5 }, { r: 1.1, psi: -.85, roll: -.1, sp: -.07, th: 2.4 }, { r: 1.045, psi: .55, roll: .16, sp: .11, th: 4.1 }, { r: 1.12, psi: 1.25, roll: -.04, sp: .06, th: 1.2 }]
    .map(S => Object.assign(S, { u: [Math.sin(S.roll), Math.cos(S.roll), 0], v: [Math.cos(S.psi) * Math.cos(S.roll), -Math.cos(S.psi) * Math.sin(S.roll), Math.sin(S.psi)] }));
  function P(x, y, z, out) { const y2 = y * cT - z * sT; out[0] = PX + x * PR; out[1] = PY - y2 * PR; out[2] = y * sT + z * cT; return out; }
  function geo(la, lo, out) { const l = lo + spin, k = Math.cos(la); return P(k * Math.sin(l), Math.sin(la), k * Math.cos(l), out); }
  const onFace = p => p[2] > 0 && p[1] < H + 30 && p[0] > -60 && p[0] < W + 60;
  function star(z) { return { x: rnd(-1, 1), y: rnd(-1, 1), z: z == null ? rnd(.08, 1) : z, p: rnd(0, TAU), sx: -99, sy: -99 }; }
  function init() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2); W = c.clientWidth || innerWidth; H = c.clientHeight || innerHeight; cx = W / 2; cy = H * .46; F = Math.max(W, H) * .6;
    c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); g.setTransform(dpr, 0, 0, dpr, 0, 0);
    PR = Math.max(W * 1.15, H * 1.3); PY0 = H * (W < 700 ? .81 : .79) + PR;
    stars = Array.from({ length: Math.round(Math.min(900, W * H / 1700)) }, () => star());
    dust = Array.from({ length: Math.round(W * H / 22000) }, () => ({ x: rnd(0, W), y: rnd(0, H), v: rnd(6, 18), s: rnd(0, TAU), a: rnd(.05, .22) }));
    arcs = []; cons = [];
  }
  addEventListener('pointermove', e => { tx = e.clientX / innerWidth - .5; ty = e.clientY / innerHeight - .5; }, { passive: true });
  // a path along the planet, broken wherever it turns away from you
  function stroke(n, at, col) {
    g.strokeStyle = col; g.beginPath(); let pen = false;
    for (let j = 0; j <= n; j++) { at(j / n, o); if (onFace(o)) { pen ? g.lineTo(o[0], o[1]) : g.moveTo(o[0], o[1]); pen = true; } else pen = false; }
    g.stroke();
  }
  function planet(t) {
    if (PY - PR > H) return;
    g.fillStyle = '#03131a'; g.beginPath(); g.arc(PX, PY, PR, 0, TAU); g.fill();
    g.lineWidth = 1;
    const step = Math.PI / 30;  // 6 degree grid
    for (let la = 0; la < Math.PI / 2; la += step) stroke(160, (k, out) => geo(la, k * TAU, out), `rgba(111,205,232,${la < .01 ? .22 : .1})`);
    for (let lo = 0; lo < TAU - .001; lo += step) stroke(54, (k, out) => geo(-.2 + k * 1.77, lo, out), 'rgba(111,205,232,.085)');
    // the limb, and the edge of the air above it
    g.strokeStyle = 'rgba(170,228,246,.55)'; g.beginPath(); g.arc(PX, PY, PR, 0, TAU); g.stroke();
    g.setLineDash([2, 7]); g.strokeStyle = 'rgba(111,205,232,.2)'; g.beginPath(); g.arc(PX, PY, PR * 1.014, 0, TAU); g.stroke(); g.setLineDash([]);
    // lights on the surface, dimmer toward the horizon
    for (const L of lights) {
      geo(L.la, L.lo, o); if (!onFace(o)) continue;
      const a = Math.min(1, o[2] * 5) * (.35 + .5 * (.5 + .5 * Math.sin(t * 1.7 + L.p)));
      g.fillStyle = L.gold ? `rgba(242,200,121,${a.toFixed(3)})` : `rgba(205,240,250,${a.toFixed(3)})`; g.fillRect(o[0] - .9, o[1] - .9, 1.8, 1.8);
    }
  }
  // satellites: a bright dot with a short fading trail, hidden only while it is behind the planet
  function orbits(t, dt) {
    for (const S of ORB) {
      S.th += S.sp * dt;
      const at = (th, out) => { const c1 = Math.cos(th), s1 = Math.sin(th); out[0] = PX + S.r * (S.u[0] * c1 + S.v[0] * s1) * PR; out[1] = PY - S.r * (S.u[1] * c1 + S.v[1] * s1) * PR; out[2] = S.u[2] * c1 + S.v[2] * s1; return out; };
      const seen = p => (p[2] > 0 || Math.hypot(p[0] - PX, p[1] - PY) > PR) && p[1] < H + 10 && p[1] > -10 && p[0] > -20 && p[0] < W + 20;
      at(S.th, o); if (!seen(o)) continue;
      const dir = Math.sign(S.sp);
      for (let q = 1; q <= 14; q++) {
        at(S.th - dir * q * .006, o2); if (!seen(o2)) break;
        g.fillStyle = `rgba(215,240,250,${(.5 * (1 - q / 15)).toFixed(3)})`; g.fillRect(o2[0] - .7, o2[1] - .7, 1.4, 1.4);
      }
      g.fillStyle = 'rgba(240,250,255,.95)'; g.fillRect(o[0] - 1.6, o[1] - 1.6, 3.2, 3.2);
      if ((t * .8 + S.th) % 1 < .12) { g.fillStyle = 'rgba(242,200,121,.95)'; g.fillRect(o[0] + 3, o[1] - 4, 2, 2); }
    }
  }
  // trade arcs between two lights on the planet, drawn in, travelled by a packet, landed, then faded
  function newArc(now) {
    const vis = []; for (const L of lights) { geo(L.la, L.lo, o); if (onFace(o) && o[2] > .08 && o[1] < H - 8) vis.push([L, o[0], o[1]]); }
    if (vis.length < 4) return;
    const A = vis[(Math.random() * vis.length) | 0], far = vis.filter(v => { const d = Math.hypot(v[1] - A[1], v[2] - A[2]); return d > W * .1 && d < W * .5; });
    if (!far.length) return; const B = far[(Math.random() * far.length) | 0];
    arcs.push({ a: A[0], b: B[0], t0: now, d: rnd(1300, 2200), gold: Math.random() < .18, h: rnd(.42, .7) });
  }
  function qp(x0, y0, qx, qy, x1, y1, t) { const u = 1 - t; return [u * u * x0 + 2 * u * t * qx + t * t * x1, u * u * y0 + 2 * u * t * qy + t * t * y1]; }
  function drawArcs(now) {
    arcs = arcs.filter(a => now - a.t0 < a.d + 2600);
    for (const a of arcs) {
      geo(a.a.la, a.a.lo, o); geo(a.b.la, a.b.lo, o2); if (!onFace(o) || !onFace(o2)) { a.t0 = Math.min(a.t0, now - a.d * 1.45); }
      const x0 = o[0], y0 = o[1], x1 = o2[0], y1 = o2[1], dist = Math.hypot(x1 - x0, y1 - y0);
      const qx = (x0 + x1) / 2, qy = Math.min(y0, y1) - Math.min(H * .42, dist * a.h + 40);
      const e = (now - a.t0) / a.d, drawn = Math.min(1, e), fade = e > 1.45 ? Math.max(0, 1 - (e - 1.45) / .9) : 1;
      const col = a.gold ? '242,200,121' : '111,205,232';
      g.lineWidth = 1; g.strokeStyle = `rgba(${col},${(.36 * fade).toFixed(3)})`; g.beginPath();
      const N = 48; for (let i = 0; i <= N * drawn; i++) { const [x, y] = qp(x0, y0, qx, qy, x1, y1, i / N); i ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke();
      if (fade <= 0) continue;
      const head = e < 1 ? e : (e - 1) * 1.6 % 1;
      for (let q = 0; q < 7; q++) {
        const tt = head - q * .012; if (tt < 0) break; const [x, y] = qp(x0, y0, qx, qy, x1, y1, tt), aa = (q ? .5 * (1 - q / 7) : 1) * fade;
        g.fillStyle = `rgba(${a.gold ? '255,226,168' : '220,246,255'},${aa.toFixed(3)})`; const r = q ? 1.6 : 2.6; g.fillRect(x - r / 2, y - r / 2, r, r);
      }
      if (e < .25) { const k2 = e / .25; g.strokeStyle = `rgba(${col},${(.6 * (1 - k2)).toFixed(3)})`; g.beginPath(); g.ellipse(x0, y0, 2 + k2 * 10, (2 + k2 * 10) * .4, 0, 0, TAU); g.stroke(); }
      if (e >= 1 && e < 1.35) { const k2 = (e - 1) / .35; g.strokeStyle = `rgba(${col},${(.75 * (1 - k2)).toFixed(3)})`; g.beginPath(); g.ellipse(x1, y1, 3 + k2 * 18, (3 + k2 * 18) * .4, 0, 0, TAU); g.stroke(); }
    }
  }
  // constellations: a bright star joins its nearest neighbours, line by line, then lets go
  function newCon(now) {
    const top = PY - PR - 30, cand = stars.filter(s => s.z < .55 && s.sx > 20 && s.sx < W - 20 && s.sy > 20 && s.sy < top);
    if (cand.length < 6) return;
    const path = [cand[(Math.random() * cand.length) | 0]], lim = Math.min(W, H) * .2;
    while (path.length < 5) {
      const p = path[path.length - 1], nx = cand.filter(s => !path.includes(s)).map(s => [s, Math.hypot(s.sx - p.sx, s.sy - p.sy)]).filter(v => v[1] < lim).sort((x, y) => x[1] - y[1])[0];
      if (!nx) break; path.push(nx[0]);
    }
    if (path.length >= 3) cons.push({ pts: path, t0: now, gold: Math.random() < .25 });
  }
  function drawCons(now) {
    cons = cons.filter(k => now - k.t0 < 4600);
    for (const k of cons) {
      const e = (now - k.t0) / 1000, segs = k.pts.length - 1, drawn = Math.min(segs, e / 1.3 * segs), a = e > 3.4 ? Math.max(0, 1 - (e - 3.4) / 1.2) : 1;
      const col = k.gold ? '242,200,121' : '195,233,245';
      g.lineWidth = 1; g.strokeStyle = `rgba(${col},${(.42 * a).toFixed(3)})`; g.beginPath(); g.moveTo(k.pts[0].sx, k.pts[0].sy);
      for (let i = 1; i <= Math.ceil(drawn); i++) { const p = k.pts[i - 1], q = k.pts[i], f = Math.min(1, drawn - (i - 1)); g.lineTo(p.sx + (q.sx - p.sx) * f, p.sy + (q.sy - p.sy) * f); }
      g.stroke();
      g.fillStyle = `rgba(${col},${(.9 * a).toFixed(3)})`;
      for (let i = 0; i <= Math.floor(drawn); i++) { const p = k.pts[i]; g.fillRect(p.sx - 1.5, p.sy - 1.5, 3, 3); g.fillRect(p.sx - 5, p.sy - .5, 10, 1); g.fillRect(p.sx - .5, p.sy - 5, 1, 10); }
    }
  }
  function frame(now) {
    requestAnimationFrame(frame);
    if (document.hidden) { last = now; return; }
    const dt = Math.min(.05, (now - last) / 1000); last = now; const t = now / 1000;
    mx += (tx - mx) * .05; my += (ty - my) * .05;
    warp += (warpTo - warp) * (warpTo > warp ? .09 : .035);
    const riseTo = warp > .3 ? 0 : 1; rise += (riseTo - rise) * (riseTo > rise ? .022 : .07);
    if (!RM) spin += dt * .022;
    PX = cx - mx * 26; PY = PY0 + Math.pow(1 - rise, 2) * H * .55 + my * 12;
    g.clearRect(0, 0, W, H);
    // stars: perspective fly-through; at warp they stretch into streaks from the centre
    const sp = (RM ? 0 : .018) + warp * 1.9, ox = -mx * 40, oy = -my * 26;
    for (const s of stars) {
      const zPrev = s.z; s.z -= sp * dt;
      if (s.z <= .02) { Object.assign(s, star(1)); continue; }
      const x = cx + ox * (1 - s.z) + s.x / s.z * F * .5, y = cy + oy * (1 - s.z) + s.y / s.z * F * .5;
      if (x < -40 || x > W + 40 || y < -40 || y > H + 40) { Object.assign(s, star(1)); continue; }
      s.sx = x; s.sy = y;
      const k = 1 - s.z, tw = .6 + .4 * Math.sin(t * (1 + k * 3) + s.p), a = Math.min(1, (.12 + k * .95) * tw);
      if (warp > .06) {
        const zp = Math.min(1.2, zPrev + sp * .05 * (1 + warp * 6)), px = cx + ox * (1 - zPrev) + s.x / zp * F * .5, py = cy + oy * (1 - zPrev) + s.y / zp * F * .5;
        g.strokeStyle = `rgba(215,240,250,${Math.min(1, a * (.5 + warp)).toFixed(3)})`; g.lineWidth = .6 + k * 1.6; g.beginPath(); g.moveTo(px, py); g.lineTo(x, y); g.stroke();
      } else {
        const r = .5 + k * 2.1; g.fillStyle = `rgba(210,238,248,${a.toFixed(3)})`; g.fillRect(x - r / 2, y - r / 2, r, r);
      }
    }
    if (!RM && warp < .2 && now > nextCon) { newCon(now); nextCon = now + rnd(2400, 4800); }
    if (warp > .15) cons = []; drawCons(now);
    // dust rising slowly
    if (!RM) for (const d of dust) {
      d.y -= d.v * dt; d.x += Math.sin(t * .6 + d.s) * .12; if (d.y < -4) { d.y = H + 4; d.x = rnd(0, W); }
      g.fillStyle = `rgba(195,233,245,${d.a})`; g.fillRect(d.x - mx * 14, d.y - my * 10, 1.4, 1.4);
    }
    planet(t);
    orbits(t, RM ? 0 : dt);
    if (!RM && rise > .92 && now > nextArc) { newArc(now); nextArc = now + rnd(420, 950); }
    drawArcs(now);
    // meteors
    if (!RM && warp < .3 && now > nextMet) { mets.push({ x: W * rnd(.3, 1.05), y: H * rnd(-.05, .4), vx: -rnd(560, 900), vy: rnd(160, 320), life: 0 }); nextMet = now + rnd(1800, 4200); }
    mets = mets.filter(m => m.life < 1);
    for (const m of mets) {
      m.life += dt; m.x += m.vx * dt; m.y += m.vy * dt;
      const k = Math.sin(Math.min(1, m.life) * Math.PI), len = .09, gr = g.createLinearGradient(m.x, m.y, m.x - m.vx * len, m.y - m.vy * len);
      gr.addColorStop(0, `rgba(235,248,255,${(.9 * k).toFixed(3)})`); gr.addColorStop(1, 'rgba(235,248,255,0)');
      g.strokeStyle = gr; g.lineWidth = 1.3; g.beginPath(); g.moveTo(m.x, m.y); g.lineTo(m.x - m.vx * len, m.y - m.vy * len); g.stroke();
    }
  }
  init(); addEventListener('resize', init); requestAnimationFrame(frame);
  window.WRLD_SPACE = { warp() { warpTo = 1; }, calm() { warpTo = 0; } };
})();
