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
    if (!e.touches || !e.touches.length) return;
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

  /* ── CONSTELLATION NODES — scale down slightly on phones for smooth 60fps ── */
  const isCompactViewport = W < 768;
  const NODE_COUNT  = isCompactViewport ? 32 : 62;
  const LINK_DIST   = isCompactViewport ? 115 : 145;
  const LINK_DIST_SQ = LINK_DIST * LINK_DIST;
  const MOUSE_REPEL = 110;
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

  /* ── PRE-RENDERED SPRITES (zero per-frame gradient allocations) ── */
  ORBS.forEach(o => {
    const size = o.r * 2;
    const spCanvas = document.createElement('canvas');
    spCanvas.width = size;
    spCanvas.height = size;
    const sctx = spCanvas.getContext('2d');
    const g = sctx.createRadialGradient(o.r, o.r, 0, o.r, o.r, o.r);
    g.addColorStop(0,    `hsla(${o.h},${o.s}%,${o.l}%,0.60)`);
    g.addColorStop(0.38, `hsla(${o.h},${o.s}%,${o.l*0.55}%,0.20)`);
    g.addColorStop(0.70, `hsla(${o.h},${o.s}%,${o.l*0.3}%,0.06)`);
    g.addColorStop(1,    `hsla(${o.h},${o.s}%,0%,0)`);
    sctx.fillStyle = g;
    sctx.fillRect(0, 0, size, size);
    o.sprite = spCanvas;
  });

  const haloSprite = document.createElement('canvas');
  haloSprite.width = 48;
  haloSprite.height = 48;
  const hctx = haloSprite.getContext('2d');
  const hg = hctx.createRadialGradient(24, 24, 0, 24, 24, 24);
  hg.addColorStop(0, 'rgba(140,155,255,0.55)');
  hg.addColorStop(1, 'rgba(140,155,255,0)');
  hctx.fillStyle = hg;
  hctx.fillRect(0, 0, 48, 48);

  const vignetteCanvas = document.createElement('canvas');
  function buildVignette() {
    vignetteCanvas.width = W;
    vignetteCanvas.height = H;
    const vctx = vignetteCanvas.getContext('2d');
    const g = vctx.createRadialGradient(W*0.5, H*0.5, H*0.05, W*0.5, H*0.5, H*1.0);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(1, 'rgba(0,0,0,0.62)');
    vctx.fillStyle = g;
    vctx.fillRect(0, 0, W, H);
  }
  buildVignette();
  window.addEventListener('resize', buildVignette, { passive: true });

  /* ── SHOOTING STARS ────────────────────────────────────── */
  const shooters = [];
  let nextShoot  = 3000;

  function spawnShooter(t) {
    const x     = Math.random() * W * 1.3 - W * 0.15;
    const len   = 80 + Math.random() * 120;
    const angle = (Math.PI / 6) + Math.random() * (Math.PI / 8);
    shooters.push({
      x, y: -10,
      dx: Math.cos(angle),
      dy: Math.sin(angle),
      speed: 9 + Math.random() * 6,
      len,
      born: t,
      duration: 800 + Math.random() * 600,
    });
  }

  /* ── DRAW ORBS (single cached drawImage) ───────────────── */
  function drawOrb(o, t) {
    const ox = o.fx * W + Math.sin(t * o.sp * 1.4 + o.h * 0.05) * W * o.amp;
    const oy = o.fy * H + Math.cos(t * o.sp       + o.h * 0.05) * H * (o.amp * 0.8);
    const gx = ox + (mouse.x - ox) * 0.028;
    const gy = oy + (mouse.y - oy) * 0.028;
    ctx.drawImage(o.sprite, gx - o.r, gy - o.r);
  }

  /* ── DRAW CONSTELLATION (batched strokes + cached halos) ── */
  const BUCKET_STYLES = [
    'rgba(160,175,255,0.035)',
    'rgba(160,175,255,0.075)',
    'rgba(160,175,255,0.13)',
    'rgba(160,175,255,0.22)',
  ];
  const buckets = [[], [], [], []];

  function drawConstellation() {
    for (let i = 0; i < nodes.length; i++) {
      const p = nodes[i];
      const dx   = p.x - mouse.x;
      const dy   = p.y - mouse.y;
      const d2   = dx * dx + dy * dy;
      if (d2 < MOUSE_REPEL * MOUSE_REPEL && d2 > 0) {
        const dist = Math.sqrt(d2);
        const f  = ((MOUSE_REPEL - dist) / MOUSE_REPEL) * 0.55;
        p.vx    += (dx / dist) * f;
        p.vy    += (dy / dist) * f;
      }
      p.vx *= 0.982;
      p.vy *= 0.982;
      p.x  += p.vx;
      p.y  += p.vy;
      if (p.x < -8)    p.x = W + 8;
      if (p.x > W + 8) p.x = -8;
      if (p.y < -8)    p.y = H + 8;
      if (p.y > H + 8) p.y = -8;
      p.pulse += p.pulseSpeed;
    }

    buckets[0].length = 0;
    buckets[1].length = 0;
    buckets[2].length = 0;
    buckets[3].length = 0;

    for (let i = 0; i < nodes.length; i++) {
      const a = nodes[i];
      for (let j = i + 1; j < nodes.length; j++) {
        const b  = nodes[j];
        const dx = a.x - b.x, dy = a.y - b.y;
        const d2 = dx * dx + dy * dy;
        if (d2 < LINK_DIST_SQ) {
          const d = Math.sqrt(d2);
          let bi = d < LINK_DIST * 0.35 ? 2 : d < LINK_DIST * 0.68 ? 1 : 0;
          if (mouse.active) {
            const mdx = (a.x + b.x) * 0.5 - mouse.x;
            const mdy = (a.y + b.y) * 0.5 - mouse.y;
            if (mdx * mdx + mdy * mdy < 32400) bi = Math.min(3, bi + 1);
          }
          buckets[bi].push(a.x, a.y, b.x, b.y);
        }
      }
    }

    ctx.lineWidth = 0.75;
    for (let bi = 0; bi < 4; bi++) {
      const pts = buckets[bi];
      if (!pts.length) continue;
      ctx.beginPath();
      for (let k = 0; k < pts.length; k += 4) {
        ctx.moveTo(pts[k], pts[k + 1]);
        ctx.lineTo(pts[k + 2], pts[k + 3]);
      }
      ctx.strokeStyle = BUCKET_STYLES[bi];
      ctx.stroke();
    }

    for (let i = 0; i < nodes.length; i++) {
      const p = nodes[i];
      const pulse_a = 0.55 + 0.45 * Math.sin(p.pulse);
      const hr = p.r * 5;
      ctx.globalAlpha = p.base_opacity * pulse_a;
      ctx.drawImage(haloSprite, p.x - hr, p.y - hr, hr * 2, hr * 2);
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fillStyle = '#c8d2ff';
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  /* ── DRAW SHOOTERS ──────────────────────────────────────── */
  function drawShooters(t) {
    for (let i = shooters.length - 1; i >= 0; i--) {
      const s    = shooters[i];
      const age  = t - s.born;
      const prog = age / s.duration;
      if (prog >= 1) { shooters.splice(i, 1); continue; }

      const alpha = Math.sin(prog * Math.PI);
      const tx    = s.x + s.dx * s.speed * age * 0.06;
      const ty    = s.y + s.dy * s.speed * age * 0.06;
      const tx0   = tx - s.dx * s.len;
      const ty0   = ty - s.dy * s.len;

      const grad = ctx.createLinearGradient(tx0, ty0, tx, ty);
      grad.addColorStop(0,   'rgba(200,215,255,0)');
      grad.addColorStop(0.6, `rgba(200,215,255,${alpha * 0.55})`);
      grad.addColorStop(1,   `rgba(255,255,255,${alpha * 0.9})`);

      ctx.beginPath();
      ctx.moveTo(tx0, ty0);
      ctx.lineTo(tx, ty);
      ctx.strokeStyle = grad;
      ctx.lineWidth   = 1.2;
      ctx.lineCap     = 'round';
      ctx.stroke();
    }
  }

  /* ── RENDER LOOP (pauses cleanly when tab hidden) ───────── */
  let rafId = null;
  function render(t) {
    if (document.hidden) { rafId = null; return; }
    rafId = requestAnimationFrame(render);

    mouse.x += (mouse.tx - mouse.x) * 0.06;
    mouse.y += (mouse.ty - mouse.y) * 0.06;

    if (t > nextShoot) {
      spawnShooter(t);
      nextShoot = t + 4000 + Math.random() * 6000;
    }

    ctx.fillStyle = '#06060a';
    ctx.fillRect(0, 0, W, H);

    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < ORBS.length; i++) drawOrb(ORBS[i], t);
    ctx.globalCompositeOperation = 'source-over';

    drawConstellation();
    drawShooters(t);
    ctx.drawImage(vignetteCanvas, 0, 0);
  }
  rafId = requestAnimationFrame(render);

  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && rafId === null) {
      rafId = requestAnimationFrame(render);
    }
  });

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
   CUSTOM CURSOR (desktop pointer devices only)
   ============================================================ */
const cursor = document.getElementById('cursor');
const cursorDot = cursor ? (cursor.querySelector('.cursor-dot') || cursor) : null;
const isFinePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
if (cursor && isFinePointer) {
  let mx = 0, my = 0, cx = 0, cy = 0, hasMoved = false;
  document.addEventListener('mousemove', e => {
    mx = e.clientX;
    my = e.clientY;
    if (!hasMoved) {
      cx = mx;
      cy = my;
      cursor.style.opacity = '1';
      cursor.style.transform = `translate3d(${cx.toFixed(1)}px, ${cy.toFixed(1)}px, 0)`;
      hasMoved = true;
    }
  }, { passive: true });
  (function animateCursor() {
    if (hasMoved) {
      cx += (mx - cx) * 0.18;
      cy += (my - cy) * 0.18;
      cursor.style.transform = `translate3d(${cx.toFixed(1)}px, ${cy.toFixed(1)}px, 0)`;
    }
    requestAnimationFrame(animateCursor);
  })();
  // Cursor hover — GSAP scales inner .cursor-dot only so #cursor translation never accumulates offsets
  if (typeof gsap !== 'undefined' && cursorDot) {
    document.querySelectorAll('a, button').forEach(el => {
      el.addEventListener('mouseenter', () => {
        gsap.to(cursorDot, { scale: 4.5, duration: 0.28, ease: 'power3.out',
          background: 'rgba(43,89,255,0.08)', borderWidth: '1px', borderColor: 'rgba(43,89,255,0.3)' });
      });
      el.addEventListener('mouseleave', () => {
        gsap.to(cursorDot, { scale: 1, duration: 0.38, ease: 'elastic.out(1,0.4)',
          background: 'var(--accent)', borderWidth: '0px' });
      });
    });
  }
}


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
    const ratio = docHeight > 0 ? Math.min(1, Math.max(0, scrollTop / docHeight)) : 0;
    bar.style.transform = `scaleX(${ratio.toFixed(4)})`;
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
   SHARED CENTERED SECTION SCROLL HELPER (Desktop + Mobile)
   ============================================================ */
window.__scrollToCentered = function scrollToCentered(targetEl) {
  if (!targetEl) return;
  const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);

  let targetY = 0;
  if (targetEl.id !== 'hero') {
    const nav = document.getElementById('nav');
    const navH = nav ? nav.offsetHeight : 72;
    const vh = window.innerHeight;
    const content = targetEl.querySelector('.container') || targetEl;
    const rect = content.getBoundingClientRect();
    const absTop = (window.scrollY || window.pageYOffset) + rect.top;
    const contentH = rect.height;

    if (contentH <= vh - navH - 24) {
      // Section fits inside viewport: center it vertically in the screen
      const usableTop = navH * 0.5;
      targetY = absTop - usableTop - (vh - usableTop - contentH) / 2;
    } else {
      // Tall section (e.g. Skills/Projects on a phone): frame headline comfortably below nav
      const topGap = Math.max(navH + 16, Math.round(vh * 0.13));
      targetY = absTop - topGap;
    }
    targetY = Math.max(0, Math.min(maxScroll, Math.round(targetY)));
  }

  const lenisInst = window.__lenisInstance;
  if (lenisInst) {
    lenisInst.resize();
    lenisInst.scrollTo(targetY, {
      force: true,
      duration: 1.25,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
    });
  } else {
    window.scrollTo({ top: targetY, behavior: 'smooth' });
  }
};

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
          a.classList.toggle('nav-active', a.dataset.nav === id);
        });
        document.querySelectorAll('.mobile-nav-link[data-mobile-nav]').forEach(a => {
          a.classList.toggle('nav-active', a.getAttribute('href') === '#' + id);
        });
      }
    });
  }, {
    rootMargin: '-40% 0px -50% 0px',
    threshold: 0
  });

  sections.forEach(s => observer.observe(s));
})();


/* ============================================================
   MOBILE HAMBURGER MENU
   ============================================================ */
(function initMobileMenu() {
  const hamburger = document.getElementById('hamburger');
  if (!hamburger) return;

  // Build the mobile menu overlay
  const overlay = document.createElement('div');
  overlay.id = 'mobile-menu';
  overlay.setAttribute('aria-hidden', 'true');
  overlay.innerHTML = `
    <button class="mobile-menu-close" id="mobileMenuClose" aria-label="Close menu">✕</button>

    <div class="mobile-nav" role="navigation" aria-label="Mobile menu">
      <a href="#about"      class="mobile-nav-link" data-mobile-nav><span class="link-inner">About</span></a>
      <a href="#skills"     class="mobile-nav-link" data-mobile-nav><span class="link-inner">Skills</span></a>
      <a href="#projects"   class="mobile-nav-link" data-mobile-nav><span class="link-inner">Projects</span></a>
      <a href="#experience" class="mobile-nav-link" data-mobile-nav><span class="link-inner">Background</span></a>
      <a href="#contact"    class="mobile-nav-link" data-mobile-nav><span class="link-inner">Contact</span></a>
    </div>

    <div class="mobile-menu-footer">
      <a href="./resume.html"
         class="mobile-resume-link" target="_blank" rel="noopener">
        Resume ↗
      </a>
      <div class="mobile-menu-social">
        <a href="tel:8840197323">Call</a>
        <div class="divider" aria-hidden="true"></div>
        <a href="https://www.linkedin.com/in/prateekoke/" target="_blank" rel="noopener noreferrer">LinkedIn</a>
        <div class="divider" aria-hidden="true"></div>
        <a href="mailto:prateekgupta0392@gmail.com">Email</a>
      </div>
    </div>
  `;
  document.body.appendChild(overlay);

  function openMenu() {
    overlay.classList.add('open');
    overlay.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
    hamburger.setAttribute('aria-label', 'Close menu');
    hamburger.classList.add('is-open');
  }

  function closeMenu() {
    overlay.classList.remove('open');
    overlay.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
    hamburger.setAttribute('aria-label', 'Open menu');
    hamburger.classList.remove('is-open');
    if (window.__lenisInstance) window.__lenisInstance.resize();
  }

  hamburger.addEventListener('click', () => {
    overlay.classList.contains('open') ? closeMenu() : openMenu();
  });

  document.getElementById('mobileMenuClose').addEventListener('click', closeMenu);

  // Close on any nav link tap — then scroll to target after overlay fades
  overlay.querySelectorAll('[data-mobile-nav]').forEach(link => {
    link.addEventListener('click', (e) => {
      e.preventDefault(); // stop instant native jump

      const href = link.getAttribute('href');
      const targetId = href ? href.replace('#', '') : null;

      closeMenu();

      // Wait for overlay fade (350ms) before scrolling centered
      setTimeout(() => {
        const targetEl = targetId ? document.getElementById(targetId) : null;
        if (!targetEl) return;
        window.__scrollToCentered(targetEl);
      }, 360);
    });
  });

  // Close on overlay background tap
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) closeMenu();
  });

  // Close on Escape key
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeMenu();
  });
})();


/* ============================================================
   PROFESSIONAL MOTION LAYER
   Requires: GSAP, ScrollTrigger, Lenis (loaded via CDN)
   ============================================================ */
(function initMotion() {

  // Guard — bail silently if libraries not loaded
  if (typeof gsap === 'undefined' || typeof ScrollTrigger === 'undefined') return;

  /* ── 1. PAGE LOADER (fast non-blocking reveal) ───────────── */
  const loader = document.createElement('div');
  loader.id = 'page-loader';
  loader.innerHTML = '<span class="loader-logo">PG</span>';
  document.body.prepend(loader);

  const loaderLogo = loader.querySelector('.loader-logo');
  gsap.timeline()
    .to(loaderLogo, { opacity: 1, duration: 0.18, ease: 'power2.out' })
    .to(loaderLogo, { opacity: 0, y: -10, duration: 0.18, ease: 'power2.in', delay: 0.05 })
    .add(() => {
      loader.classList.add('done');
      setTimeout(() => loader.remove(), 420);
    });


  /* ── 2. LENIS SMOOTH SCROLL ──────────────────────────────── */
  let lenis = null;

  if (typeof Lenis !== 'undefined') {
    lenis = new Lenis({
      duration: 0.85,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothTouch: false,
      syncTouch: false,
    });
    window.__lenisInstance = lenis;

    gsap.ticker.add((time) => lenis.raf(time * 1000));
    gsap.ticker.lagSmoothing(0);
    lenis.on('scroll', ScrollTrigger.update);
  }

  gsap.registerPlugin(ScrollTrigger);

  /* ── 2b. SMOOTH ANCHOR NAVIGATION — center target section on screen ── */
  document.addEventListener('click', (e) => {
    const anchor = e.target.closest('a[href^="#"]');
    if (!anchor) return;
    if (anchor.hasAttribute('data-mobile-nav') || anchor.hasAttribute('data-case')) return;

    const targetId = anchor.getAttribute('href').slice(1);
    if (!targetId) return;

    const targetEl = document.getElementById(targetId);
    if (!targetEl) return;

    e.preventDefault();
    window.__scrollToCentered(targetEl);
  });


  /* ── 3. HERO TEXT — WORD SPLIT + STAGGER REVEAL ──────────── */
  function splitIntoWords(el) {
    if (!el) return [];

    // Walk child nodes directly — never regex innerHTML.
    // No text-node spaces inserted; spacing is handled entirely by CSS margin-right
    // on .split-word so inline-block whitespace collapse is not an issue.
    const childNodes = Array.from(el.childNodes);
    el.innerHTML = '';

    childNodes.forEach((node) => {
      if (node.nodeType === Node.TEXT_NODE) {
        const words = node.textContent.split(/\s+/).filter(w => w.length > 0);
        words.forEach(word => {
          const wrapper = document.createElement('span');
          wrapper.className = 'split-word';
          const inner = document.createElement('span');
          inner.className = 'inner';
          inner.textContent = word;
          wrapper.appendChild(inner);
          el.appendChild(wrapper);
        });
      } else if (node.nodeType === Node.ELEMENT_NODE) {
        // Wrap element nodes (em, span.accent-word) as single word unit
        const wrapper = document.createElement('span');
        wrapper.className = 'split-word';
        const inner = document.createElement('span');
        inner.className = 'inner';
        inner.appendChild(node.cloneNode(true));
        wrapper.appendChild(inner);
        el.appendChild(wrapper);
      }
    });

    return el.querySelectorAll('.inner');
  }

  const heroName = document.querySelector('.hero-name');
  const heroRole = document.querySelector('.hero-role');

  if (heroName && heroRole) {
    const nameWords = splitIntoWords(heroName);
    const roleWords = splitIntoWords(heroRole);

    // Make content visible immediately — GSAP animates FROM
    gsap.set([...nameWords, ...roleWords], { y: '102%' });

    gsap.timeline({ delay: 0.12 })
      .to(nameWords, {
        y: '0%',
        duration: 0.65,
        ease: 'power4.out',
        stagger: 0.055,
      })
      .to(roleWords, {
        y: '0%',
        duration: 0.65,
        ease: 'power4.out',
        stagger: 0.055,
      }, '-=0.45');
  }

  // Hero eyebrow — clip-path wipe in
  const eyebrow = document.querySelector('.hero-eyebrow');
  if (eyebrow) {
    gsap.fromTo(eyebrow,
      { clipPath: 'inset(0 100% 0 0)', opacity: 0 },
      { clipPath: 'inset(0 0% 0 0)', opacity: 1, duration: 0.5, ease: 'power3.out', delay: 0.08 }
    );
  }

  // Hero desc + actions — fade up
  gsap.fromTo('.hero-desc, .hero-actions',
    { opacity: 0, y: 16 },
    { opacity: 1, y: 0, duration: 0.55, ease: 'power3.out', stagger: 0.08, delay: 0.35 }
  );


  /* ── 4. SECTION HEADINGS — CLEAN FADE+RISE ON SCROLL ── */
  // No DOM mutation — pure opacity/y GSAP animation preserves original HTML perfectly
  document.querySelectorAll('#about h2, #skills h2, #projects h2, #experience h3').forEach(heading => {
    gsap.fromTo(heading,
      { opacity: 0, y: 28 },
      {
        opacity: 1,
        y: 0,
        duration: 0.8,
        ease: 'power3.out',
        scrollTrigger: {
          trigger: heading,
          start: 'top 84%',
          once: true,
        },
      }
    );
  });


  /* ── 5. CONTACT HEADING — CLEAN FADE+RISE ── */
  const contactH = document.getElementById('contactHeading');
  if (contactH) {
    gsap.fromTo(contactH,
      { opacity: 0, y: 32 },
      {
        opacity: 1,
        y: 0,
        duration: 0.95,
        ease: 'power3.out',
        scrollTrigger: {
          trigger: contactH,
          start: 'top 80%',
          once: true,
        },
      }
    );
  }


  /* ── 6. PROJECT LIST — KINETIC STAGGER ───────────────────── */
  const projectItems = document.querySelectorAll('.project-item');
  projectItems.forEach((item, i) => {
    gsap.fromTo(item,
      { opacity: 0, x: -24 },
      {
        opacity: 1,
        x: 0,
        duration: 0.65,
        ease: 'power3.out',
        scrollTrigger: {
          trigger: item,
          start: 'top 84%',
          once: true,
        },
        delay: i * 0.07,
      }
    );
  });


  /* ── 7. SKILL GROUPS — STAGGER GRID ENTRANCE ─────────────── */
  const skillGroups = document.querySelectorAll('.skill-group');
  gsap.fromTo(skillGroups,
    { opacity: 0, y: 28, scale: 0.97 },
    {
      opacity: 1,
      y: 0,
      scale: 1,
      duration: 0.6,
      ease: 'power3.out',
      stagger: {
        amount: 0.45,
        from: 'start',
      },
      scrollTrigger: {
        trigger: '#skills .skills-grid',
        start: 'top 80%',
        once: true,
      },
    }
  );


  /* ── 8. ABOUT STATS — COUNT UP IS ALREADY HANDLED,
          ADD STAGGER ENTRANCE ─────────────────────────────── */
  gsap.fromTo('.stat-item',
    { opacity: 0, y: 20 },
    {
      opacity: 1,
      y: 0,
      duration: 0.55,
      ease: 'power3.out',
      stagger: 0.08,
      scrollTrigger: {
        trigger: '.about-stats',
        start: 'top 85%',
        once: true,
      },
    }
  );


  /* ── 9. TIMELINE ITEMS — slide in with dot pop ───────────── */
  document.querySelectorAll('.timeline-item').forEach((item, i) => {
    gsap.fromTo(item,
      { opacity: 0, x: -20 },
      {
        opacity: 1,
        x: 0,
        duration: 0.6,
        ease: 'power3.out',
        scrollTrigger: {
          trigger: item,
          start: 'top 86%',
          once: true,
          onEnter: () => item.classList.add('in-view'),
        },
        delay: i % 3 * 0.1,
      }
    );
  });


  /* ── 10. PHOTO FRAME — bracket animation trigger ── */
  const photoFrame = document.querySelector('.photo-frame');
  if (photoFrame) {
    ScrollTrigger.create({
      trigger: photoFrame,
      start: 'top 80%',
      once: true,
      onEnter: () => photoFrame.classList.add('in-view'),
    });
  }


  /* ── 11. MAGNETIC HOVER — compact CTA buttons only (zero large-card reflow) ── */
  if (window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
    document.querySelectorAll('.btn-primary[data-magnetic], .btn-ghost[data-magnetic]').forEach(el => {
      const strength = el.classList.contains('btn-primary') ? 0.32 : 0.2;
      let rect = null;

      el.addEventListener('mouseenter', () => { rect = el.getBoundingClientRect(); }, { passive: true });
      el.addEventListener('mousemove', (e) => {
        if (!rect) rect = el.getBoundingClientRect();
        const cx = rect.left + rect.width  * 0.5;
        const cy = rect.top  + rect.height * 0.5;
        gsap.to(el, {
          x: (e.clientX - cx) * strength,
          y: (e.clientY - cy) * strength,
          duration: 0.35,
          ease: 'power3.out',
          overwrite: 'auto',
        });
      }, { passive: true });

      el.addEventListener('mouseleave', () => {
        rect = null;
        gsap.to(el, {
          x: 0,
          y: 0,
          duration: 0.45,
          ease: 'elastic.out(1, 0.5)',
          overwrite: 'auto',
        });
      }, { passive: true });
    });
  }


  /* ── 12. MARQUEE — pause/resume smooth via CSS ────────────── */
  // Already handled by CSS .marquee-track:hover


  /* ── 13. HORIZONTAL RULE WIPE — for any <hr> elements ────── */
  document.querySelectorAll('hr').forEach(hr => {
    gsap.fromTo(hr,
      { scaleX: 0, transformOrigin: 'left' },
      {
        scaleX: 1,
        duration: 0.8,
        ease: 'power3.out',
        scrollTrigger: { trigger: hr, start: 'top 85%', once: true },
      }
    );
  });


  /* ── 14. FOOTER — fade up ────────────────────────────────── */
  gsap.fromTo('footer .footer-inner',
    { opacity: 0, y: 16 },
    {
      opacity: 1,
      y: 0,
      duration: 0.6,
      ease: 'power3.out',
      scrollTrigger: { trigger: 'footer', start: 'top 92%', once: true },
    }
  );


  /* ── 15. CURSOR — upgrade to follow with momentum ─────────── */
  // Outer #cursor handles position; inner .cursor-dot handles GSAP scale states
  const cursorDotEl = document.querySelector('#cursor .cursor-dot');
  if (cursorDotEl) {
    document.querySelectorAll('.project-arrow').forEach(el => {
      el.closest('.project-item')?.addEventListener('mouseenter', () => {
        gsap.to(cursorDotEl, { scale: 3, duration: 0.3, ease: 'power3.out' });
      });
      el.closest('.project-item')?.addEventListener('mouseleave', () => {
        gsap.to(cursorDotEl, { scale: 1, duration: 0.4, ease: 'elastic.out(1,0.5)' });
      });
    });
  }

  // Refresh ScrollTrigger after everything is set
  ScrollTrigger.refresh();

})();


/* ============================================================
   NEXT-LEVEL MOTION — UPGRADE LAYER 2
   ============================================================ */
(function initMotionLayer2() {

  /* ── 1. SCROLL LABEL — section-aware vertical text ─────── */
  const scrollLabel = document.getElementById('scroll-label');
  const sections = [
    { id: 'hero',       label: 'Intro' },
    { id: 'about',      label: 'About' },
    { id: 'skills',     label: 'Skills' },
    { id: 'projects',   label: 'Work' },
    { id: 'experience', label: 'Background' },
    { id: 'contact',    label: "Let's talk" },
  ];

  if (scrollLabel) {
    const labelObserver = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          const match = sections.find(s => s.id === entry.target.id);
          if (match) {
            scrollLabel.classList.add('hidden');
            setTimeout(() => {
              scrollLabel.textContent = match.label;
              scrollLabel.classList.remove('hidden');
            }, 220);
          }
        }
      });
    }, { threshold: 0.35 });

    sections.forEach(s => {
      const el = document.getElementById(s.id);
      if (el) labelObserver.observe(el);
    });

    // Hide on footer
    const footer = document.querySelector('footer');
    if (footer) {
      const footerObs = new IntersectionObserver(entries => {
        if (entries[0].isIntersecting) scrollLabel.classList.add('hidden');
        else scrollLabel.classList.remove('hidden');
      }, { threshold: 0.1 });
      footerObs.observe(footer);
    }
  }


  /* ── 2. NAV FLASH on Lenis scroll-to ───────────────────── */
  // Intercept anchor clicks for nav flash effect
  document.querySelectorAll('.nav-links a[data-nav], .mobile-nav-link[data-mobile-nav]').forEach(link => {
    link.addEventListener('click', () => {
      const targetNav = link.dataset.nav || link.getAttribute('href')?.replace('#','');
      if (!targetNav) return;
      const navLink = document.querySelector(`.nav-links a[data-nav="${targetNav}"]`);
      if (!navLink) return;
      navLink.classList.remove('flash');
      void navLink.offsetWidth; // reflow to restart animation
      navLink.classList.add('flash');
      setTimeout(() => navLink.classList.remove('flash'), 800);
    });
  });


  /* ── 3. ABOUT TEXT — clean fade+rise, no DOM mutation ── */
  if (typeof gsap !== 'undefined') {
    document.querySelectorAll('.about-text').forEach((para, i) => {
      gsap.fromTo(para,
        { opacity: 0, y: 20 },
        {
          opacity: 1,
          y: 0,
          duration: 0.65,
          ease: 'power3.out',
          delay: i * 0.12,
          scrollTrigger: {
            trigger: para,
            start: 'top 86%',
            once: true,
          },
        }
      );
    });
  }


  /* ── 4. SECTION HEADING ACCENT LINE ─────────────────────── */
  // Add accent line under about h2
  const aboutH2 = document.querySelector('#about h2');
  if (aboutH2) {
    const line = document.createElement('span');
    line.className = 'section-heading-line reveal';
    aboutH2.after(line);
  }


  /* ── 5. PHOTOS — no parallax, both images stay completely fixed ── */


  /* ── 6. MARQUEE SPEED — pure GPU CSS marquee (zero animation resets on scroll) ── */


  /* ── 7. GSAP — about text paragraphs entrance ───────────── */
  if (typeof gsap !== 'undefined') {
    // about-text handled by motion layer 1 individual ScrollTriggers above

    // Contact sub and links entrance — only if not already handled by reveal class
    gsap.fromTo('.contact-sub',
      { opacity: 0, y: 16 },
      {
        opacity: 1,
        y: 0,
        duration: 0.6,
        ease: 'power3.out',
        scrollTrigger: {
          trigger: '#contact',
          start: 'top 75%',
          once: true,
        },
      }
    );

    // Projects header
    gsap.fromTo('.projects-header .label, .projects-header .btn-ghost',
      { opacity: 0, y: 12 },
      {
        opacity: 1,
        y: 0,
        duration: 0.5,
        ease: 'power3.out',
        stagger: 0.1,
        scrollTrigger: {
          trigger: '.projects-header',
          start: 'top 82%',
          once: true,
        },
      }
    );

    // Exp grid labels
    gsap.fromTo('.exp-col h3',
      { opacity: 0, y: 14 },
      {
        opacity: 1,
        y: 0,
        duration: 0.55,
        ease: 'power3.out',
        stagger: 0.15,
        scrollTrigger: {
          trigger: '.exp-grid',
          start: 'top 80%',
          once: true,
        },
      }
    );
  }


  /* ── 8. CONTACT LINK HOVER — handled by general <a> cursor listener ── */


  /* ── 9. SKILL TAG HOVER — cursor shrink (desktop fine pointer only) ── */
  const cursorDotEl2 = document.querySelector('#cursor .cursor-dot');
  if (cursorDotEl2 && isFinePointer && typeof gsap !== 'undefined') {
    document.querySelectorAll('.skill-tag').forEach(tag => {
      tag.addEventListener('mouseenter', () => {
        gsap.to(cursorDotEl2, { scale: 0.4, duration: 0.2, ease: 'power3.out',
          background: 'var(--accent)' });
      });
      tag.addEventListener('mouseleave', () => {
        gsap.to(cursorDotEl2, { scale: 1, duration: 0.35, ease: 'elastic.out(1,0.4)',
          background: 'var(--accent)' });
      });
    });
  }


  /* ── 10. PAGE — subtle entrance scale on load ───────────── */
  if (typeof gsap !== 'undefined') {
    gsap.fromTo('body',
      { opacity: 0 },
      { opacity: 1, duration: 0.4, ease: 'power2.out', delay: 0.05 }
    );
  }

  /* Refresh ScrollTrigger after all additions */
  if (typeof ScrollTrigger !== 'undefined') {
    setTimeout(() => ScrollTrigger.refresh(), 300);
  }

})();


/* ============================================================
   CASE STUDY MODAL - preserves page look, shows project notes
   ============================================================ */
(function initCaseStudyModal() {
  const modal = document.getElementById('caseModal');
  if (!modal) return;

  const backdrop = document.getElementById('caseModalBackdrop');
  const closeBtn = document.getElementById('caseModalClose');
  const eyebrowEl = document.getElementById('caseModalEyebrow');
  const titleEl = document.getElementById('caseModalTitle');
  const subEl = document.getElementById('caseModalSub');
  const metricsEl = document.getElementById('caseModalMetrics');
  const bodyEl = document.getElementById('caseModalBody');
  const tagsEl = document.getElementById('caseModalTags');

  const CASES = {
    agency: {
      eyebrow: '01 / Marketing & Brand Support',
      title: 'Client Landing Pages & Positioning',
      sub: 'The 10X Agency (Internship) · May to Jun 2026',
      metrics: [
        { val: 'WordPress', label: 'Client landing pages' },
        { val: '20+', label: 'Local businesses researched' },
        { val: '2', label: 'Client niches (Real Estate & Interiors)' },
      ],
      points: [
        'Built responsive WordPress and Elementor landing pages for real estate and interior design clients so incoming visitors understood the offer and inquiry CTA clearly.',
        'Looked at competitor sites and messaging angles to support client pitch decks and show clearer ways to differentiate services.',
        'Supported local lead-generation outreach to 20+ businesses and cleaned up basic on-page SEO (headings, titles, page structure).',
      ],
      tags: ['Landing Pages', 'Competitor Research', 'Brand Positioning', 'On-Page SEO', 'WordPress'],
    },
    outbound: {
      eyebrow: '02 / Messaging & Growth',
      title: 'Outbound Messaging & Lead Gen',
      sub: 'Leverage Remote · Jul 2026 to Nov 2026',
      metrics: [
        { val: '30+', label: 'Leads (month 1 launch)' },
        { val: '40%+', label: 'LinkedIn acceptance (from <10%)' },
        { val: '60%', label: 'Email open rate (from 15%)' },
        { val: '6+', label: 'Messaging tests (6 active)' },
      ],
      points: [
        'Set up LinkedIn and cold email outbound workflows from zero across Jul to Nov 2026 without a ready-made playbook.',
        'Brought in 30+ qualified leads and 2 to 4 discovery calls in the opening month, testing 6+ copy variations to keep 6 active sequences running on weekly open and reply trends.',
        'Kept communication simple and transparent with weekly progress check-ins directly with leadership.',
      ],
      tags: ['A/B Copy Testing', 'Outbound Messaging', 'LinkedIn & Email', 'Weekly Tracking'],
    },
  };

  function openModal(key) {
    const data = CASES[key];
    if (!data) return;

    eyebrowEl.textContent = data.eyebrow;
    titleEl.textContent = data.title;
    subEl.textContent = data.sub;

    metricsEl.innerHTML = data.metrics.map(m => `
      <div class="case-metric">
        <div class="case-metric-val serif">${m.val}</div>
        <div class="case-metric-lbl">${m.label}</div>
      </div>
    `).join('');

    bodyEl.innerHTML = `<ul>${data.points.map(p => `<li>${p}</li>`).join('')}</ul>`;
    tagsEl.innerHTML = data.tags.map(t => `<span class="project-tag">${t}</span>`).join('');

    modal.classList.add('open');
    modal.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
  }

  function closeModal() {
    modal.classList.remove('open');
    modal.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
    if (window.location.hash && window.location.hash.startsWith('#case-')) {
      history.replaceState(null, '', window.location.pathname + window.location.search + '#projects');
    }
  }

  function openFromHash() {
    const hash = window.location.hash || '';
    if (!hash.startsWith('#case-')) return;
    const key = hash.slice('#case-'.length);
    if (CASES[key]) {
      openModal(key);
    }
  }

  document.querySelectorAll('.project-item[data-case]').forEach(card => {
    card.addEventListener('click', (e) => {
      e.preventDefault();
      openModal(card.dataset.case);
    });
  });

  if (closeBtn) closeBtn.addEventListener('click', closeModal);
  if (backdrop) backdrop.addEventListener('click', closeModal);
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && modal.classList.contains('open')) closeModal();
  });
  window.addEventListener('hashchange', openFromHash);
  openFromHash();
})();
