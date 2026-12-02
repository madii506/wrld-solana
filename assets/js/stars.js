// deep space behind the page: three depths of stars drifting slowly, twinkling, leaning with the pointer, and now and
// then a meteor. Plain canvas, paused when the tab is hidden, still when reduced motion is asked for.
(function () {
  const c = document.getElementById('stars'); if (!c) return;
  const g = c.getContext('2d'), RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let W = 0, H = 0, stars = [], mets = [], mx = 0, my = 0, tx = 0, ty = 0, last = performance.now(), nextMet = performance.now() + 2500;
  function init() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2); W = c.clientWidth || innerWidth; H = c.clientHeight || innerHeight;
    c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); g.setTransform(dpr, 0, 0, dpr, 0, 0);
    stars = Array.from({ length: Math.round(W * H / 2600) }, () => ({ x: Math.random() * W, y: Math.random() * H, z: Math.pow(Math.random(), 2.2), p: Math.random() * 6.283, s: .6 + Math.random() * 1.1 }));
  }
  addEventListener('pointermove', e => { tx = e.clientX / innerWidth - .5; ty = e.clientY / innerHeight - .5; }, { passive: true });
  function frame(now) {
    requestAnimationFrame(frame);
    if (document.hidden) { last = now; return; }
    const dt = Math.min(.05, (now - last) / 1000); last = now; const t = now / 1000;
    mx += (tx - mx) * .04; my += (ty - my) * .04;
    g.clearRect(0, 0, W, H);
    for (const s of stars) {
      if (!RM) { s.x -= (1.5 + s.z * 9) * dt; if (s.x < -3) { s.x = W + 3; s.y = Math.random() * H; } }
      const tw = .55 + .45 * Math.sin(t * (.5 + s.z * 2.2) + s.p), a = (.16 + s.z * .75) * tw, r = s.s * (.55 + s.z * .9);
      g.fillStyle = `rgba(205,236,246,${a.toFixed(3)})`;
      g.fillRect(s.x - mx * 30 * s.z, s.y - my * 20 * s.z, r, r);
    }
    if (!RM && now > nextMet) { const y = Math.random() * H * .6; mets.push({ x: W * (.35 + Math.random() * .65), y, vx: -(520 + Math.random() * 360), vy: 150 + Math.random() * 140, life: 0 }); nextMet = now + 4500 + Math.random() * 7000; }
    mets = mets.filter(m => m.life < 1.1);
    for (const m of mets) {
      m.life += dt; m.x += m.vx * dt; m.y += m.vy * dt;
      const k = Math.sin(Math.min(1, m.life / 1.1) * Math.PI), len = .085;
      const gr = g.createLinearGradient(m.x, m.y, m.x - m.vx * len, m.y - m.vy * len);
      gr.addColorStop(0, `rgba(230,246,252,${(.85 * k).toFixed(3)})`); gr.addColorStop(1, 'rgba(230,246,252,0)');
      g.strokeStyle = gr; g.lineWidth = 1.2; g.beginPath(); g.moveTo(m.x, m.y); g.lineTo(m.x - m.vx * len, m.y - m.vy * len); g.stroke();
    }
  }
  init(); addEventListener('resize', init); requestAnimationFrame(frame);
})();
