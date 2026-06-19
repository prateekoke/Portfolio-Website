/* ============================================================
   BACKGROUND — Reactive Aurora + Constellation Web + Nebula
   ============================================================ */
(function initBackground() {
  const canvas = document.getElementById('bg-canvas');
  const ctx    = canvas.getContext('2d');
  let W, H;

  /* ── Mouse / pointer ──────────────────────────────────── */
  const mouse = { x: -999, y: -999, tx: -999, ty: -999, active: false };

  function resize() {
    W = canvas.width  = window.innerWidth;
    H = canvas.height = window.innerHeight;
    mouse.tx = W * 0.35;
    mouse.ty = H * 0.55;
  }
  window.addEventListener('resize', resize, { passive: true });
  resize();

  window.addEventListener('mousemove', e => {
    mouse.tx     = e.clientX;
    mouse.ty     = e.clientY;
    mouse.active = true;
  }, { passive: true });
  window.addEventListener('touchmove', e => {
    mouse.tx     = e.touches[0].clientX;
    mouse.ty     = e.touches[0].clientY;
    mouse.active = true;
  }, { passive: true });

  /* ── Colour palette ───────────────────────────────────── */
  // Deep space: very dark desaturated navy-violet
  // Nebula orbs: indigo 240°, violet 270°, teal 185°, amber 38° (rare)
  // Background base: #06060a

  /* ── NEBULA ORBS — slow drifting glows ────────────────── */
  const ORBS = [
    { fx:0.12, fy:0.22, r:580, h:234, s:80, l:10, amp:0.10, sp:0.00011 },
    { fx:0.78, fy:0.58, r:520, h:258, s:72, l: 9, amp:0.09, sp:0.00017 },
    { fx:0.50, fy:0.82, r:460, h:210, s:65, l: 8, amp:0.08, sp:0.00014 },
    { fx:0.88, fy:0.14, r:420, h:272, s:70, l:10, amp:0.11, sp:0.00021 },
    { fx:0.25, fy:0.68, r:380, h:244, s:60, l: 7, amp:0.07, sp:0.00016 },
    { fx:0.65, fy:0.35, r:440, h: 38, s:40, l: 6, amp:0.06, sp:0.000088 }, // warm amber — very subtle
  ];

  /* ── CONSTELLATION NODES — drifting stars with web ───── */
  const NODE_COUNT  = 88;
  const LINK_DIST   = 148;  // max px distance to draw edge
  const MOUSE_REPEL = 110;  // px radius where mouse pushes nodes
  const nodes = [];

  function mkNode() {
    const angle  = Math.random() * Math.PI * 2;
    const speed  = 0.12 + Math.random() * 0.18;
    return {
      x:  Math.random() * W,
      y:  Math.random() * H,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      r:  Math.random() * 1.4 + 0.5,
      base_opacity: 0.3 + Math.random() * 0.45,
      pulse:       Math.random() * Math.PI * 2,
      pulseSpeed:  0.006 + Math.random() * 0.009,
    };
  }
  for (let i = 0; i < NODE_COUNT; i++) nodes.push(mkNode());

  /* ── SHOOTING STARS ────────────────────────────────────── */
  const shooters = [];
  let nextShoot  = 3000;

  function spawnShooter(t) {
    // start from a random top-edge position, travel diagonally
    const x    = Math.random() * W * 1.3 - W * 0.15;
    const len  = 80 + Math.random() * 120;
    const angle = (Math.PI / 6) + Math.random() * (Math.PI / 8); // 30–52°
    shooters.push({
      x, y: -10,
      dx: Math.cos(angle),
      dy: Math.sin(angle),
      speed: 9 + Math.random() * 6,
      len,
      life: 1,  // 0=dead, 1=alive
      born: t,
      duration: 800 + Math.random() * 600,
    });
  }

  /* ── DRAW ORBS ─────────────────────────────────────────── */
  function drawOrb(o, t) {
    const ox = o.fx * W + Math.sin(t * o.sp * 1.4 + o.h * 0.05) * W * o.amp;
    const oy = o.fy * H + Math.cos(t * o.sp       + o.h * 0.05) * H * (o.amp * 0.8);
    // orb gently attracted to mouse
    const gx = ox + (mouse.x - ox) * 0.028;
    const gy = oy + (mouse.y - oy) * 0.028;
    const lv = o.l + Math.sin(t * o.sp * 2.1) * 3.5;

    const g = ctx.createRadialGradient(gx, gy, 0, gx, gy, o.r);
    g.addColorStop(0,    `hsla(${o.h},${o.s}%,${lv}%,0.60)`);
    g.addColorStop(0.38, `hsla(${o.h},${o.s}%,${lv*0.55}%,0.20)`);
    g.addColorStop(0.70, `hsla(${o.h},${o.s}%,${lv*0.3}%,0.06)`);
    g.addColorStop(1,    `hsla(${o.h},${o.s}%,0%,0)`);

    ctx.beginPath();
    ctx.arc(gx, gy, o.r, 0, Math.PI * 2);
    ctx.fillStyle = g;
    ctx.fill();
  }

  /* ── DRAW CONSTELLATION ─────────────────────────────────── */
  function drawConstellation() {
    // Move nodes
    nodes.forEach(p => {
      // Mouse repulsion
      const dx   = p.x - mouse.x;
      const dy   = p.y - mouse.y;
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist < MOUSE_REPEL && dist > 0) {
        const f  = ((MOUSE_REPEL - dist) / MOUSE_REPEL) * 0.55;
        p.vx    += (dx / dist) * f;
        p.vy    += (dy / dist) * f;
      }
      p.vx *= 0.982;
      p.vy *= 0.982;
      p.x  += p.vx;
      p.y  += p.vy;
      // Wrap
      if (p.x < -8)    p.x = W + 8;
      if (p.x > W + 8) p.x = -8;
      if (p.y < -8)    p.y = H + 8;
      if (p.y > H + 8) p.y = -8;
      p.pulse += p.pulseSpeed;
    });

    // Draw edges first (under nodes)
    for (let i = 0; i < nodes.length; i++) {
      for (let j = i + 1; j < nodes.length; j++) {
        const a  = nodes[i], b = nodes[j];
        const dx = a.x - b.x, dy = a.y - b.y;
        const d  = Math.sqrt(dx*dx + dy*dy);
        if (d < LINK_DIST) {
          // Extra brightness when mouse is near the midpoint
          const mx2  = (a.x + b.x) * 0.5;
          const my2  = (a.y + b.y) * 0.5;
          const mdx  = mx2 - mouse.x, mdy = my2 - mouse.y;
          const mdist = Math.sqrt(mdx*mdx + mdy*mdy);
          const hover = mouse.active ? Math.max(0, 1 - mdist / 180) : 0;

          const alpha = (1 - d / LINK_DIST) * (0.06 + hover * 0.20);
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.strokeStyle = `rgba(160,175,255,${alpha})`;
          ctx.lineWidth   = 0.7 + hover * 0.8;
          ctx.stroke();
        }
      }
    }

    // Draw nodes
    nodes.forEach(p => {
      const pulse_a = 0.55 + 0.45 * Math.sin(p.pulse);

      // Glow halo on node
      const glow = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r * 5);
      glow.addColorStop(0, `rgba(140,155,255,${p.base_opacity * pulse_a * 0.6})`);
      glow.addColorStop(1, 'rgba(140,155,255,0)');
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r * 5, 0, Math.PI * 2);
      ctx.fillStyle = glow;
      ctx.fill();

      // Core dot
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(200,210,255,${p.base_opacity * pulse_a})`;
      ctx.fill();
    });
  }

  /* ── DRAW SHOOTERS ──────────────────────────────────────── */
  function drawShooters(t) {
    for (let i = shooters.length - 1; i >= 0; i--) {
      const s    = shooters[i];
      const age  = t - s.born;
      const prog = age / s.duration;
      if (prog >= 1) { shooters.splice(i, 1); continue; }

      // ease: fast in, slow out, fade at both ends
      const alpha = Math.sin(prog * Math.PI);
      const tx    = s.x + s.dx * s.speed * age * 0.06;
      const ty    = s.y + s.dy * s.speed * age * 0.06;
      const tx0   = tx - s.dx * s.len;
      const ty0   = ty - s.dy * s.len;

      const grad = ctx.createLinearGradient(tx0, ty0, tx, ty);
      grad.addColorStop(0,   'rgba(200,215,255,0)');
      grad.addColorStop(0.6, `rgba(200,215,255,${alpha * 0.55})`);
      grad.addColorStop(1,   `rgba(255,255,255,${alpha * 0.9})`);

      ctx.save();
      ctx.beginPath();
      ctx.moveTo(tx0, ty0);
      ctx.lineTo(tx, ty);
      ctx.strokeStyle = grad;
      ctx.lineWidth   = 1.2;
      ctx.lineCap     = 'round';
      ctx.stroke();
      ctx.restore();
    }
  }

  /* ── VIGNETTE ───────────────────────────────────────────── */
  function drawVignette() {
    const g = ctx.createRadialGradient(W*0.5, H*0.5, H*0.05, W*0.5, H*0.5, H*1.0);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(1, 'rgba(0,0,0,0.62)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  }

  /* ── RENDER LOOP ────────────────────────────────────────── */
  let lastT = 0;
  function render(t) {
    requestAnimationFrame(render);

    // Smooth mouse lag
    mouse.x = mouse.x === undefined ? mouse.tx : mouse.x + (mouse.tx - mouse.x) * 0.06;
    mouse.y = mouse.y === undefined ? mouse.ty : mouse.y + (mouse.ty - mouse.y) * 0.06;

    // Schedule shooting stars
    if (t > nextShoot) {
      spawnShooter(t);
      nextShoot = t + 4000 + Math.random() * 6000;
    }

    // ── Base fill ──
    ctx.fillStyle = '#06060a';
    ctx.fillRect(0, 0, W, H);

    // ── Nebula orbs (lighter composite = luminous glow) ──
    ctx.globalCompositeOperation = 'lighter';
    ORBS.forEach(o => drawOrb(o, t));
    ctx.globalCompositeOperation = 'source-over';

    // ── Constellation web ──
    ctx.lineWidth = 0.7;
    drawConstellation();

    // ── Shooting stars ──
    drawShooters(t);

    // ── Vignette ──
    drawVignette();

    lastT = t;
  }
  requestAnimationFrame(render);

  // Hero photo fade-in
  const heroPhoto = document.querySelector('.hero-photo-bg');
  if (heroPhoto) {
    const img = heroPhoto.querySelector('img');
    if (img && img.complete) heroPhoto.classList.add('loaded');
    else if (img) img.addEventListener('load', () => heroPhoto.classList.add('loaded'));
  }
})();


/* ============================================================
   NAVBAR — pill morphs full-width → centred capsule
   Hide on scroll-down, reappear on any scroll-up
   ============================================================ */
(function initNav() {
  const nav  = document.getElementById('nav');
  let lastY  = 0;
  let ticking = false;

  function onScroll() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      const y = window.scrollY;

      // Pill style: scrolled vs at-top
      if (y > 60) {
        nav.classList.add('scrolled');
      } else {
        nav.classList.remove('scrolled');
      }

      // Hide/show behaviour
      if (y > 120) {
        if (y > lastY + 4) {
          // Scrolling down → hide
          nav.classList.add('nav-hidden');
          nav.classList.remove('nav-show');
        } else if (y < lastY - 2) {
          // Scrolling up even a little → show
          nav.classList.remove('nav-hidden');
          nav.classList.add('nav-show');
        }
      } else {
        nav.classList.remove('nav-hidden');
      }

      lastY   = y;
      ticking = false;
    });
  }

  window.addEventListener('scroll', onScroll, { passive: true });
})();


  /* ============================================================
     NAV HEIGHT CSS VAR — keep CSS synced with runtime nav height
     ============================================================ */
  function updateNavHeightVar() {
    const nav = document.getElementById('nav');
    if (!nav) return;
    const h = nav.offsetHeight || 72;
    document.documentElement.style.setProperty('--nav-height', h + 'px');
  }
  window.addEventListener('load', updateNavHeightVar);
  window.addEventListener('resize', updateNavHeightVar);


/* ============================================================
   SCROLL REVEAL
   ============================================================ */
const revealEls = document.querySelectorAll('.reveal');
const revealObserver = new IntersectionObserver(entries => {
  entries.forEach(e => {
    if (e.isIntersecting) {
      e.target.classList.add('visible');
      revealObserver.unobserve(e.target);
    }
  });
}, { threshold: 0.12 });
revealEls.forEach(el => revealObserver.observe(el));


/* ============================================================
   CUSTOM CURSOR
   ============================================================ */
const cursor = document.getElementById('cursor');
let mx = 0, my = 0, cx = 0, cy = 0;
document.addEventListener('mousemove', e => { mx = e.clientX; my = e.clientY; });
(function animateCursor() {
  cx += (mx - cx) * 0.15;
  cy += (my - cy) * 0.15;
  cursor.style.left = cx + 'px';
  cursor.style.top  = cy + 'px';
  requestAnimationFrame(animateCursor);
})();
document.querySelectorAll('a,button,.project-item,.skill-group').forEach(el => {
  el.addEventListener('mouseenter', () => cursor.classList.add('big'));
  el.addEventListener('mouseleave', () => cursor.classList.remove('big'));
});


/* ============================================================
   COUNT-UP STATS
   ============================================================ */
const countEls = document.querySelectorAll('[data-count]');
const countObserver = new IntersectionObserver(entries => {
  entries.forEach(e => {
    if (!e.isIntersecting) return;
    const el      = e.target;
    const target  = parseFloat(el.dataset.count);
    const isFloat = String(target).includes('.');
    let start     = null;
    const dur     = 1200;
    function step(ts) {
      if (!start) start = ts;
      const p     = Math.min((ts - start) / dur, 1);
      const eased = 1 - Math.pow(1 - p, 3);
      el.textContent = isFloat ? (eased * target).toFixed(1) : Math.round(eased * target);
      if (p < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
    countObserver.unobserve(el);
  });
}, { threshold: 0.5 });
countEls.forEach(el => countObserver.observe(el));


/* ============================================================
   MARQUEE SPEED ON MOBILE
   ============================================================ */
if (window.matchMedia('(max-width:600px)').matches) {
  document.querySelectorAll('.marquee-track').forEach(t => {
    t.style.animationDuration = '18s';
  });
}


/* ============================================================
   SCROLL PROGRESS BAR
   ============================================================ */
(function initScrollProgress() {
  const bar = document.getElementById('scroll-progress');
  if (!bar) return;

  let rafPending = false;

  function updateProgress() {
    const scrollTop = window.scrollY || document.documentElement.scrollTop;
    const docHeight = document.documentElement.scrollHeight - document.documentElement.clientHeight;
    const pct = docHeight > 0 ? (scrollTop / docHeight) * 100 : 0;
    bar.style.width = pct + '%';
    rafPending = false;
  }

  window.addEventListener('scroll', () => {
    if (!rafPending) {
      rafPending = true;
      requestAnimationFrame(updateProgress);
    }
  }, { passive: true });

  // Set initial state
  updateProgress();
})();


/* ============================================================
   COPY EMAIL BUTTON
   ============================================================ */
(function initCopyEmail() {
  const btn = document.getElementById('copyEmailBtn');
  if (!btn) return;

  btn.addEventListener('click', async (e) => {
    e.preventDefault(); // prevent the mailto link firing
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText('prateekgupta0392@gmail.com');
    } catch {
      const ta = document.createElement('textarea');
      ta.value = 'prateekgupta0392@gmail.com';
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }

    btn.classList.add('copied');
    btn.innerHTML = '<svg width="13" height="13" viewBox="0 0 13 13" fill="none" aria-hidden="true"><path d="M2 7l3 3 6-6" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';

    setTimeout(() => {
      btn.classList.remove('copied');
      btn.innerHTML = '<svg width="13" height="13" viewBox="0 0 14 14" fill="none" aria-hidden="true"><rect x="4" y="4" width="8" height="8" rx="1.5" stroke="currentColor" stroke-width="1.3"/><path d="M2 10V2.5A.5.5 0 0 1 2.5 2H10" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/></svg>';
    }, 2200);
  });
})();


/* ============================================================
   NAV ACTIVE SECTION HIGHLIGHT — IntersectionObserver
   ============================================================ */
(function initActiveNav() {
  const navLinks = document.querySelectorAll('.nav-links a[data-nav]');
  if (!navLinks.length) return;

  const sections = ['about', 'skills', 'projects', 'experience', 'contact']
    .map(id => document.getElementById(id))
    .filter(Boolean);

  const observer = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        const id = entry.target.id;
        navLinks.forEach(a => {
          if (a.dataset.nav === id) {
            a.classList.add('nav-active');
          } else {
            a.classList.remove('nav-active');
          }
        });
      }
    });
  }, {
    rootMargin: '-40% 0px -50% 0px',
    threshold: 0
  });

  sections.forEach(s => observer.observe(s));
})();
