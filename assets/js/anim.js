// WRLD motion layer: scroll progress, magnetic buttons, 3D tilt on cards, drifting headings, odometer prices,
// and the departures-board band of the world's cities. All of it stands down under reduced motion.
(() => {
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches, fine = matchMedia('(pointer: fine)').matches;
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  function progress() {
    const b = document.createElement('div'); b.className = 'sprog'; document.body.appendChild(b);
    const f = () => { const h = document.documentElement.scrollHeight - innerHeight; b.style.transform = `scaleX(${h > 0 ? Math.min(1, scrollY / h) : 0})`; };
    f(); addEventListener('scroll', f, { passive: true }); addEventListener('resize', f);
  }
  function magnetic() {
    if (!fine) return;
    document.addEventListener('pointermove', e => {
      const b = e.target.closest && e.target.closest('.btn'); if (!b || b.closest('.pn, .t-top, .wmodal')) return;
      const r = b.getBoundingClientRect(), x = (e.clientX - r.left - r.width / 2) / r.width, y = (e.clientY - r.top - r.height / 2) / r.height;
      b.style.transform = `translate(${x * 8}px, ${y * 6 - 2}px)`;
    });
    document.addEventListener('pointerout', e => { const b = e.target.closest && e.target.closest('.btn'); if (b && !b.contains(e.relatedTarget)) b.style.transform = ''; });
  }
  function tilt() {
    if (!fine) return;
    const SEL = '.mk, .xc, .ck, .step, .stat, .ph3, .wkcard, .qcard';
    document.addEventListener('pointermove', e => {
      const c = e.target.closest && e.target.closest(SEL); if (!c) return;
      const r = c.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
      c.style.transform = `perspective(900px) rotateX(${(-y * 5).toFixed(2)}deg) rotateY(${(x * 6).toFixed(2)}deg) translateY(-4px)`;
      c.style.setProperty('--mx', ((x + .5) * 100).toFixed(1) + '%'); c.style.setProperty('--my', ((y + .5) * 100).toFixed(1) + '%');
    });
    document.addEventListener('pointerout', e => { const c = e.target.closest && e.target.closest(SEL); if (c && !c.contains(e.relatedTarget)) c.style.transform = ''; });
  }
  function drift() {
    const hs = $$('.head > div:first-child, .page-head .wrap'); if (!hs.length) return;
    let ticking = false;
    const f = () => { ticking = false; const vh = innerHeight; hs.forEach(h => { const r = h.getBoundingClientRect(); if (r.bottom < -100 || r.top > vh + 100) return; h.style.translate = `0 ${Math.max(-22, Math.min(22, (r.top + r.height / 2 - vh / 2) * -.035)).toFixed(1)}px`; }); };
    addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(f); } }, { passive: true }); f();
  }
  // the departures board: every city, its local time and its state, sliding by
  function cities() {
    const band = $('#citymq'); if (!band || !window.WRLD) return;
    const { W, esc } = WRLD, track = $('.track', band);
    const draw = () => {
      const now = Date.now();
      const row = W.EX.map(e => { const s = W.state(e, now); return `<span class="cm${s.open ? ' open' : ''}"><b>${esc(e.city.toUpperCase())}</b><span class="tt">${W.hhmm(s.local)}</span><i></i><em>${s.open ? 'OPEN' : s.lunch ? 'LUNCH' : 'CLOSED'}</em></span>`; }).join('') +
        `<span class="cm open w"><b>WRLD</b><span class="tt">24/7</span><i></i><em>ALWAYS OPEN</em></span>`;
      track.innerHTML = row + row;
    };
    draw(); setInterval(draw, 15000);
  }
  // odometer: a price that moves rolls to its new value
  window.WRLD && (WRLD.roll = (el, from, to, fmt) => { if (RM || from == null || !isFinite(from)) { el.textContent = fmt(to); return; } el.dataset.v = from; WRLD.countTo(el, to, fmt, 900); });
  document.addEventListener('DOMContentLoaded', () => { progress(); cities(); if (RM) return; magnetic(); tilt(); drift(); });
})();

// ---------- cursor ring: trails the pointer, opens up over anything clickable (fine pointers only) ----------
(function () {
  if (!matchMedia('(pointer: fine)').matches || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const c = document.createElement('div'); c.className = 'wcur'; c.setAttribute('aria-hidden', 'true'); document.body.appendChild(c);
  let x = 0, y = 0, tx = 0, ty = 0, on = false, moving = false;
  const step = () => {
    x += (tx - x) * .22; y += (ty - y) * .22; c.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0)`;
    if (Math.abs(tx - x) + Math.abs(ty - y) > .3) requestAnimationFrame(step); else moving = false;
  };
  addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse') return;
    tx = e.clientX; ty = e.clientY;
    if (!on) { on = true; x = tx; y = ty; c.classList.add('on'); }
    if (!moving) { moving = true; requestAnimationFrame(step); }
  }, { passive: true });
  document.documentElement.addEventListener('mouseleave', () => { c.classList.remove('on'); on = false; });
  document.addEventListener('pointerover', e => c.classList.toggle('hov', !!e.target.closest('a, button, [role="button"], input, select, label, summary')));
  addEventListener('pointerdown', () => c.classList.add('dn')); addEventListener('pointerup', () => c.classList.remove('dn'));
})();

// ---------- kinetic type: two rows of the line, huge, drifting opposite ways and skewing with scroll speed ----------
(function () {
  const box = document.querySelector('.kin'); if (!box) return;
  const spk = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 0 11.3 8.7 20 10 11.3 11.3 10 20 8.7 11.3 0 10 8.7 8.7Z"/></svg>';
  const rows = [...box.querySelectorAll('.kin-row')].map(r => {
    const words = r.dataset.words.split('|'), unit = words.map(w => `<span class="w">${w}</span>${spk}`).join('');
    r.innerHTML = `<div class="kin-t">${unit}${unit}${unit}${unit}</div>`;
    return { t: r.firstElementChild, d: +r.dataset.dir || 1, x: 0, w: 0 };
  });
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const measure = () => rows.forEach(r => { r.w = r.t.scrollWidth / 4; if (r.d < 0) r.x = -r.w; });
  measure(); addEventListener('resize', measure);
  let vis = false, v = 0, lastY = scrollY, raf = 0;
  const tick = () => {
    const y = scrollY; v = v * .88 + (y - lastY) * .12; lastY = y;
    rows.forEach(r => {
      r.x -= r.d * (.55 + Math.min(14, Math.abs(v)) * .55);
      if (r.x <= -2 * r.w) r.x += r.w; if (r.x > 0) r.x -= r.w;
      r.t.style.transform = `translate3d(${r.x.toFixed(1)}px,0,0) skewX(${Math.max(-10, Math.min(10, -v * .3 * r.d)).toFixed(2)}deg)`;
    });
    raf = vis ? requestAnimationFrame(tick) : 0;
  };
  new IntersectionObserver(es => { vis = es[0].isIntersecting; if (vis && !raf) { lastY = scrollY; raf = requestAnimationFrame(tick); } }).observe(box);
})();
