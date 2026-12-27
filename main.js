/* ============================================================
   BACKGROUND — Reactive Aurora + Constellation Web + Nebula
   ============================================================ */
(function initBackground() {
  const canvas = document.getElementById('bg-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) return;

  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  let W = window.innerWidth;
  let H = window.innerHeight;

  const mouse = { x: -999, y: -999, tx: -999, ty: -999, active: false };

  function syncDimensions() {
    W = canvas.width = window.innerWidth;
    H = canvas.height = window.innerHeight;
    if (!mouse.active) {
      mouse.tx = W * 0.35;
      mouse.ty = H * 0.55;
      mouse.x = mouse.tx;
      mouse.y = mouse.ty;
    }
  }
  syncDimensions();

  window.addEventListener('mousemove', (e) => {
    mouse.tx = e.clientX;
    mouse.ty = e.clientY;
    mouse.active = true;
  }, { passive: true });

  window.addEventListener('touchmove', (e) => {
    if (!e.touches || !e.touches.length) return;
    mouse.tx = e.touches[0].clientX;
    mouse.ty = e.touches[0].clientY;
    mouse.active = true;
  }, { passive: true });

  const ORBS = [
    { fx: 0.12, fy: 0.22, r: 580, h: 234, s: 80, l: 10, amp: 0.10, sp: 0.00011 },
    { fx: 0.78, fy: 0.58, r: 520, h: 258, s: 72, l:  9, amp: 0.09, sp: 0.00017 },
    { fx: 0.50, fy: 0.82, r: 460, h: 210, s: 65, l:  8, amp: 0.08, sp: 0.00014 },
    { fx: 0.88, fy: 0.14, r: 420, h: 272, s: 70, l: 10, amp: 0.11, sp: 0.00021 },
    { fx: 0.25, fy: 0.68, r: 380, h: 244, s: 60, l:  7, amp: 0.07, sp: 0.00016 },
    { fx: 0.65, fy: 0.35, r: 440, h:  38, s: 40, l:  6, amp: 0.06, sp: 0.000088 },
  ];

  const isCompactViewport = W < 768;
  const NODE_COUNT = isCompactViewport ? 30 : 58;
  const LINK_DIST = isCompactViewport ? 115 : 145;
  const LINK_DIST_SQ = LINK_DIST * LINK_DIST;
  const MOUSE_REPEL = 110;
  const nodes = [];

  for (let i = 0; i < NODE_COUNT; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 0.12 + Math.random() * 0.18;
    nodes.push({
      x: Math.random() * W,
      y: Math.random() * H,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      r: Math.random() * 1.4 + 0.5,
      baseOpacity: 0.3 + Math.random() * 0.45,
      pulse: Math.random() * Math.PI * 2,
      pulseSpeed: 0.006 + Math.random() * 0.009,
    });
  }

  /* Pre-rendered orb sprites (zero per-frame gradient allocations) */
  ORBS.forEach((o) => {
    const size = o.r * 2;
    const spCanvas = document.createElement('canvas');
    spCanvas.width = size;
    spCanvas.height = size;
    const sctx = spCanvas.getContext('2d');
    const g = sctx.createRadialGradient(o.r, o.r, 0, o.r, o.r, o.r);
    g.addColorStop(0,    `hsla(${o.h},${o.s}%,${o.l}%,0.60)`);
    g.addColorStop(0.38, `hsla(${o.h},${o.s}%,${o.l * 0.55}%,0.20)`);
    g.addColorStop(0.70, `hsla(${o.h},${o.s}%,${o.l * 0.3}%,0.06)`);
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
    const g = vctx.createRadialGradient(W * 0.5, H * 0.5, H * 0.05, W * 0.5, H * 0.5, H);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(1, 'rgba(0,0,0,0.62)');
    vctx.fillStyle = g;
    vctx.fillRect(0, 0, W, H);
  }
  buildVignette();

  let resizeTimer = null;
  window.addEventListener('resize', () => {
    syncDimensions();
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      buildVignette();
      if (reducedMotionQuery.matches) drawFrame(0, false);
    }, 150);
  }, { passive: true });

  const shooters = [];
  let nextShoot = 3000;

  function spawnShooter(t) {
    const x = Math.random() * W * 1.3 - W * 0.15;
    const len = 80 + Math.random() * 120;
    const angle = (Math.PI / 6) + Math.random() * (Math.PI / 8);
    shooters.push({
      x,
      y: -10,
      dx: Math.cos(angle),
      dy: Math.sin(angle),
      speed: 9 + Math.random() * 6,
      len,
      born: t,
      duration: 800 + Math.random() * 600,
    });
  }

  function drawOrb(o, t) {
    const ox = o.fx * W + Math.sin(t * o.sp * 1.4 + o.h * 0.05) * W * o.amp;
    const oy = o.fy * H + Math.cos(t * o.sp + o.h * 0.05) * H * (o.amp * 0.8);
    const gx = ox + (mouse.x - ox) * 0.028;
    const gy = oy + (mouse.y - oy) * 0.028;
    ctx.drawImage(o.sprite, gx - o.r, gy - o.r);
  }

  const BUCKET_STYLES = [
    'rgba(160,175,255,0.035)',
    'rgba(160,175,255,0.075)',
    'rgba(160,175,255,0.13)',
    'rgba(160,175,255,0.22)',
  ];
  const buckets = [[], [], [], []];

  function drawConstellation(animateNodes) {
    if (animateNodes) {
      for (let i = 0; i < nodes.length; i++) {
        const p = nodes[i];
        const dx = p.x - mouse.x;
        const dy = p.y - mouse.y;
        const d2 = dx * dx + dy * dy;
        if (d2 < MOUSE_REPEL * MOUSE_REPEL && d2 > 0) {
          const dist = Math.sqrt(d2);
          const f = ((MOUSE_REPEL - dist) / MOUSE_REPEL) * 0.55;
          p.vx += (dx / dist) * f;
          p.vy += (dy / dist) * f;
        }
        p.vx *= 0.982;
        p.vy *= 0.982;
        p.x += p.vx;
        p.y += p.vy;
        if (p.x < -8) p.x = W + 8;
        if (p.x > W + 8) p.x = -8;
        if (p.y < -8) p.y = H + 8;
        if (p.y > H + 8) p.y = -8;
        p.pulse += p.pulseSpeed;
      }
    }

    buckets[0].length = 0;
    buckets[1].length = 0;
    buckets[2].length = 0;
    buckets[3].length = 0;

    for (let i = 0; i < nodes.length; i++) {
      const a = nodes[i];
      for (let j = i + 1; j < nodes.length; j++) {
        const b = nodes[j];
        const dx = a.x - b.x;
        const dy = a.y - b.y;
        const d2 = dx * dx + dy * dy;
        if (d2 < LINK_DIST_SQ) {
          const d = Math.sqrt(d2);
          let bi = d < LINK_DIST * 0.35 ? 2 : d < LINK_DIST * 0.68 ? 1 : 0;
          if (mouse.active && animateNodes) {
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
      const pulseAlpha = animateNodes ? 0.55 + 0.45 * Math.sin(p.pulse) : 0.75;
      const hr = p.r * 5;
      ctx.globalAlpha = p.baseOpacity * pulseAlpha;
      ctx.drawImage(haloSprite, p.x - hr, p.y - hr, hr * 2, hr * 2);
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fillStyle = '#c8d2ff';
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawShooters(t) {
    for (let i = shooters.length - 1; i >= 0; i--) {
      const s = shooters[i];
      const age = t - s.born;
      const prog = age / s.duration;
      if (prog >= 1) {
        shooters.splice(i, 1);
        continue;
      }

      const alpha = Math.sin(prog * Math.PI);
      const tx = s.x + s.dx * s.speed * age * 0.06;
      const ty = s.y + s.dy * s.speed * age * 0.06;
      const tx0 = tx - s.dx * s.len;
      const ty0 = ty - s.dy * s.len;

      const grad = ctx.createLinearGradient(tx0, ty0, tx, ty);
      grad.addColorStop(0, 'rgba(200,215,255,0)');
      grad.addColorStop(0.6, `rgba(200,215,255,${alpha * 0.55})`);
      grad.addColorStop(1, `rgba(255,255,255,${alpha * 0.9})`);

      ctx.beginPath();
      ctx.moveTo(tx0, ty0);
      ctx.lineTo(tx, ty);
      ctx.strokeStyle = grad;
      ctx.lineWidth = 1.2;
      ctx.lineCap = 'round';
      ctx.stroke();
    }
  }

  function drawFrame(t, animate) {
    ctx.fillStyle = '#06060a';
    ctx.fillRect(0, 0, W, H);

    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < ORBS.length; i++) drawOrb(ORBS[i], t);
    ctx.globalCompositeOperation = 'source-over';

    drawConstellation(animate);
    if (animate) drawShooters(t);
    ctx.drawImage(vignetteCanvas, 0, 0);
  }

  let rafId = null;
  function render(t) {
    if (document.hidden || reducedMotionQuery.matches) {
      rafId = null;
      return;
    }
    rafId = requestAnimationFrame(render);

    mouse.x += (mouse.tx - mouse.x) * 0.06;
    mouse.y += (mouse.ty - mouse.y) * 0.06;

    if (t > nextShoot) {
      spawnShooter(t);
      nextShoot = t + 4000 + Math.random() * 6000;
    }

    drawFrame(t, true);
  }

  if (reducedMotionQuery.matches) {
    drawFrame(0, false);
  } else {
    rafId = requestAnimationFrame(render);
  }

  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && !reducedMotionQuery.matches && rafId === null) {
      rafId = requestAnimationFrame(render);
    }
  });

  reducedMotionQuery.addEventListener('change', () => {
    if (reducedMotionQuery.matches) {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      drawFrame(0, false);
    } else if (!document.hidden && rafId === null) {
      rafId = requestAnimationFrame(render);
    }
  });

  const heroPhoto = document.querySelector('.hero-photo-bg');
  if (heroPhoto) {
    const img = heroPhoto.querySelector('img');
    if (img && img.complete) heroPhoto.classList.add('loaded');
    else if (img) img.addEventListener('load', () => heroPhoto.classList.add('loaded'), { once: true });
  }
})();


/* ============================================================
   NAVBAR + SCROLL PROGRESS BAR + SCROLL LABEL
   ============================================================ */
(function initNavigationAndScrollUI() {
  const nav = document.getElementById('nav');
  const progressBar = document.getElementById('scroll-progress');
  const scrollLabel = document.getElementById('scroll-label');
  let lastY = window.scrollY || 0;
  let scrollRafPending = false;

  function onScrollFrame() {
    const y = window.scrollY || document.documentElement.scrollTop || 0;

    if (nav) {
      nav.classList.toggle('scrolled', y > 60);
      if (y > 120) {
        if (y > lastY + 4) {
          nav.classList.add('nav-hidden');
          nav.classList.remove('nav-show');
        } else if (y < lastY - 2) {
          nav.classList.remove('nav-hidden');
          nav.classList.add('nav-show');
        }
      } else {
        nav.classList.remove('nav-hidden');
      }
    }

    if (progressBar) {
      const docHeight = document.documentElement.scrollHeight - document.documentElement.clientHeight;
      const ratio = docHeight > 0 ? Math.min(1, Math.max(0, y / docHeight)) : 0;
      progressBar.style.transform = `scaleX(${ratio.toFixed(4)})`;
    }

    lastY = y;
    scrollRafPending = false;
  }

  window.addEventListener('scroll', () => {
    if (!scrollRafPending) {
      scrollRafPending = true;
      requestAnimationFrame(onScrollFrame);
    }
  }, { passive: true });
  onScrollFrame();

  /* Active nav section highlight */
  const navLinks = document.querySelectorAll('.nav-links a[data-nav]');
  const mobileLinks = document.querySelectorAll('.mobile-nav-link[data-mobile-nav]');
  const observedSections = ['about', 'skills', 'projects', 'experience', 'contact']
    .map((id) => document.getElementById(id))
    .filter(Boolean);

  if (navLinks.length && observedSections.length) {
    const navObserver = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        const id = entry.target.id;
        navLinks.forEach((a) => a.classList.toggle('nav-active', a.dataset.nav === id));
        mobileLinks.forEach((a) => a.classList.toggle('nav-active', a.getAttribute('href') === `#${id}`));
      });
    }, { rootMargin: '-40% 0px -50% 0px', threshold: 0 });

    observedSections.forEach((s) => navObserver.observe(s));
  }

  /* Scroll-synced right-edge vertical label */
  if (scrollLabel) {
    const labelSections = [
      { id: 'hero', label: 'Intro' },
      { id: 'about', label: 'About' },
      { id: 'skills', label: 'Skills' },
      { id: 'projects', label: 'Work' },
      { id: 'experience', label: 'Background' },
      { id: 'contact', label: "Let's talk" },
    ];
    let swapTimer = null;

    const labelObserver = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        const match = labelSections.find((s) => s.id === entry.target.id);
        if (!match || scrollLabel.textContent === match.label) return;
        scrollLabel.classList.add('hidden');
        clearTimeout(swapTimer);
        swapTimer = setTimeout(() => {
          scrollLabel.textContent = match.label;
          scrollLabel.classList.remove('hidden');
        }, 200);
      });
    }, { threshold: 0.35 });

    labelSections.forEach((s) => {
      const el = document.getElementById(s.id);
      if (el) labelObserver.observe(el);
    });

    const footer = document.querySelector('footer');
    if (footer) {
      const footerObs = new IntersectionObserver((entries) => {
        scrollLabel.classList.toggle('hidden', entries[0].isIntersecting);
      }, { threshold: 0.1 });
      footerObs.observe(footer);
    }
  }

  /* Nav link highlight flash on tap without forced layout reflow */
  document.querySelectorAll('.nav-links a[data-nav], .mobile-nav-link[data-mobile-nav]').forEach((link) => {
    link.addEventListener('click', () => {
      const targetNav = link.dataset.nav || link.getAttribute('href')?.replace('#', '');
      if (!targetNav) return;
      const navLink = document.querySelector(`.nav-links a[data-nav="${targetNav}"]`);
      if (!navLink) return;
      navLink.classList.remove('flash');
      requestAnimationFrame(() => {
        navLink.classList.add('flash');
        setTimeout(() => navLink.classList.remove('flash'), 800);
      });
    });
  });
})();


/* ============================================================
   SCROLL REVEAL (CSS fallback + heading accent underline)
   ============================================================ */
const revealObserver = new IntersectionObserver((entries) => {
  entries.forEach((e) => {
    if (e.isIntersecting) {
      e.target.classList.add('visible');
      revealObserver.unobserve(e.target);
    }
  });
}, { threshold: 0.12 });
document.querySelectorAll('.reveal').forEach((el) => revealObserver.observe(el));


/* ============================================================
   CUSTOM CURSOR (desktop pointer devices, settles cleanly at rest)
   ============================================================ */
(function initCustomCursor() {
  const cursor = document.getElementById('cursor');
  const cursorDot = cursor ? cursor.querySelector('.cursor-dot') : null;
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!cursor || !cursorDot || !finePointer || reducedMotion) return;

  let mx = 0;
  let my = 0;
  let cx = 0;
  let cy = 0;
  let hasMoved = false;
  let rafId = null;

  function step() {
    cx += (mx - cx) * 0.2;
    cy += (my - cy) * 0.2;
    cursor.style.transform = `translate3d(${cx.toFixed(1)}px, ${cy.toFixed(1)}px, 0)`;

    if (Math.abs(mx - cx) < 0.08 && Math.abs(my - cy) < 0.08) {
      cx = mx;
      cy = my;
      cursor.style.transform = `translate3d(${cx.toFixed(1)}px, ${cy.toFixed(1)}px, 0)`;
      rafId = null;
      return;
    }
    rafId = requestAnimationFrame(step);
  }

  document.addEventListener('mousemove', (e) => {
    mx = e.clientX;
    my = e.clientY;
    if (!hasMoved) {
      cx = mx;
      cy = my;
      cursor.style.opacity = '1';
      cursor.style.transform = `translate3d(${cx.toFixed(1)}px, ${cy.toFixed(1)}px, 0)`;
      hasMoved = true;
    } else if (rafId === null) {
      rafId = requestAnimationFrame(step);
    }
  }, { passive: true });

  if (typeof gsap === 'undefined') return;

  document.querySelectorAll('a, button').forEach((el) => {
    el.addEventListener('mouseenter', () => {
      gsap.to(cursorDot, {
        scale: 4.5,
        duration: 0.28,
        ease: 'power3.out',
        background: 'rgba(43,89,255,0.08)',
        borderWidth: '1px',
        borderColor: 'rgba(43,89,255,0.3)',
      });
    });
    el.addEventListener('mouseleave', () => {
      gsap.to(cursorDot, {
        scale: 1,
        duration: 0.38,
        ease: 'elastic.out(1,0.4)',
        background: 'var(--accent)',
        borderWidth: '0px',
      });
    });
  });

  document.querySelectorAll('.project-item').forEach((el) => {
    el.addEventListener('mouseenter', () => {
      gsap.to(cursorDot, { scale: 3, duration: 0.3, ease: 'power3.out' });
    });
    el.addEventListener('mouseleave', () => {
      gsap.to(cursorDot, { scale: 1, duration: 0.4, ease: 'elastic.out(1,0.5)' });
    });
  });

  document.querySelectorAll('.skill-tag').forEach((tag) => {
    tag.addEventListener('mouseenter', () => {
      gsap.to(cursorDot, { scale: 0.4, duration: 0.2, ease: 'power3.out', background: 'var(--accent)' });
    });
    tag.addEventListener('mouseleave', () => {
      gsap.to(cursorDot, { scale: 1, duration: 0.35, ease: 'elastic.out(1,0.4)', background: 'var(--accent)' });
    });
  });
})();


/* ============================================================
   MARQUEE SPEED ON MOBILE
   ============================================================ */
if (window.matchMedia('(max-width:600px)').matches) {
  document.querySelectorAll('.marquee-track').forEach((t) => {
    t.style.animationDuration = '18s';
  });
}


/* ============================================================
   COPY EMAIL BUTTON (CSS icon state toggle, zero innerHTML)
   ============================================================ */
(function initCopyEmail() {
  const btn = document.getElementById('copyEmailBtn');
  if (!btn) return;
  let resetTimer = null;

  btn.addEventListener('click', async () => {
    const email = 'prateekgupta0392@gmail.com';
    try {
      await navigator.clipboard.writeText(email);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = email;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }

    btn.classList.add('copied');
    btn.setAttribute('aria-label', 'Email address copied');
    clearTimeout(resetTimer);
    resetTimer = setTimeout(() => {
      btn.classList.remove('copied');
      btn.setAttribute('aria-label', 'Copy email address');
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
      const usableTop = navH * 0.5;
      targetY = absTop - usableTop - (vh - usableTop - contentH) / 2;
    } else {
      const topGap = Math.max(navH + 16, Math.round(vh * 0.13));
      targetY = absTop - topGap;
    }
    targetY = Math.max(0, Math.min(maxScroll, Math.round(targetY)));
  }

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const lenisInst = window.__lenisInstance;
  if (lenisInst) {
    lenisInst.resize();
    lenisInst.scrollTo(targetY, {
      force: true,
      duration: reducedMotion ? 0 : 1.15,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
    });
  } else {
    window.scrollTo({ top: targetY, behavior: reducedMotion ? 'auto' : 'smooth' });
  }
};


/* ============================================================
   ACCESSIBLE FOCUS TRAP HELPER
   ============================================================ */
function trapFocusWithin(container, e) {
  if (e.key !== 'Tab') return;
  const focusables = container.querySelectorAll('a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])');
  if (!focusables.length) return;
  const first = focusables[0];
  const last = focusables[focusables.length - 1];
  if (e.shiftKey && document.activeElement === first) {
    e.preventDefault();
    last.focus();
  } else if (!e.shiftKey && document.activeElement === last) {
    e.preventDefault();
    first.focus();
  }
}


/* ============================================================
   MOBILE HAMBURGER MENU (static HTML overlay + focus management)
   ============================================================ */
(function initMobileMenu() {
  const hamburger = document.getElementById('hamburger');
  const overlay = document.getElementById('mobile-menu');
  const closeBtn = document.getElementById('mobileMenuClose');
  if (!hamburger || !overlay || !closeBtn) return;

  let lastFocused = null;

  function openMenu() {
    lastFocused = document.activeElement;
    overlay.classList.add('open');
    overlay.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
    if (window.__lenisInstance) window.__lenisInstance.stop();
    hamburger.setAttribute('aria-label', 'Close menu');
    hamburger.setAttribute('aria-expanded', 'true');
    hamburger.classList.add('is-open');
    closeBtn.focus({ preventScroll: true });
  }

  function closeMenu(restoreFocus = true) {
    if (!overlay.classList.contains('open')) return;
    overlay.classList.remove('open');
    overlay.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
    hamburger.setAttribute('aria-label', 'Open menu');
    hamburger.setAttribute('aria-expanded', 'false');
    hamburger.classList.remove('is-open');
    if (window.__lenisInstance) {
      window.__lenisInstance.start();
      window.__lenisInstance.resize();
    }
    if (restoreFocus && lastFocused instanceof HTMLElement) {
      lastFocused.focus({ preventScroll: true });
    }
  }

  hamburger.addEventListener('click', () => {
    overlay.classList.contains('open') ? closeMenu() : openMenu();
  });

  closeBtn.addEventListener('click', () => closeMenu());

  overlay.querySelectorAll('[data-mobile-nav]').forEach((link) => {
    link.addEventListener('click', (e) => {
      e.preventDefault();
      const href = link.getAttribute('href');
      const targetId = href ? href.replace('#', '') : null;

      closeMenu(false);

      setTimeout(() => {
        const targetEl = targetId ? document.getElementById(targetId) : null;
        if (targetEl) window.__scrollToCentered(targetEl);
      }, 340);
    });
  });

  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) closeMenu();
  });

  document.addEventListener('keydown', (e) => {
    if (!overlay.classList.contains('open')) return;
    if (e.key === 'Escape') {
      closeMenu();
    } else {
      trapFocusWithin(overlay, e);
    }
  });
})();


/* ============================================================
   MOTION LAYER (GSAP + Lenis, instant first paint, zero reveal conflict)
   ============================================================ */
(function initMotion() {
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reducedMotion || typeof gsap === 'undefined' || typeof ScrollTrigger === 'undefined') {
    document.querySelectorAll('.reveal').forEach((el) => el.classList.add('visible'));
    return;
  }

  function clearReveal(el) {
    if (!el) return;
    revealObserver.unobserve(el);
    el.classList.remove('reveal', 'reveal-delay-1', 'reveal-delay-2', 'reveal-delay-3', 'reveal-delay-4', 'visible');
  }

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

  function splitIntoWords(el) {
    if (!el) return [];
    const childNodes = Array.from(el.childNodes);
    const fragment = document.createDocumentFragment();

    childNodes.forEach((node) => {
      if (node.nodeType === Node.TEXT_NODE) {
        const words = node.textContent.split(/\s+/).filter((w) => w.length > 0);
        words.forEach((word) => {
          const wrapper = document.createElement('span');
          wrapper.className = 'split-word';
          const inner = document.createElement('span');
          inner.className = 'inner';
          inner.textContent = word;
          wrapper.appendChild(inner);
          fragment.appendChild(wrapper);
        });
      } else if (node.nodeType === Node.ELEMENT_NODE) {
        const wrapper = document.createElement('span');
        wrapper.className = 'split-word';
        const inner = document.createElement('span');
        inner.className = 'inner';
        inner.appendChild(node.cloneNode(true));
        wrapper.appendChild(inner);
        fragment.appendChild(wrapper);
      }
    });

    el.replaceChildren(fragment);
    return el.querySelectorAll('.inner');
  }

  const heroName = document.querySelector('.hero-name');
  const heroRole = document.querySelector('.hero-role');
  if (heroName && heroRole) {
    const nameWords = splitIntoWords(heroName);
    const roleWords = splitIntoWords(heroRole);
    gsap.set([...nameWords, ...roleWords], { y: '102%' });

    gsap.timeline({ delay: 0.02 })
      .to(nameWords, { y: '0%', duration: 0.58, ease: 'power4.out', stagger: 0.05 })
      .to(roleWords, { y: '0%', duration: 0.58, ease: 'power4.out', stagger: 0.05 }, '-=0.4');
  }

  const eyebrow = document.querySelector('.hero-eyebrow');
  if (eyebrow) {
    gsap.fromTo(eyebrow,
      { clipPath: 'inset(0 100% 0 0)', opacity: 0 },
      { clipPath: 'inset(0 0% 0 0)', opacity: 1, duration: 0.45, ease: 'power3.out', delay: 0.04 }
    );
  }

  gsap.fromTo('.hero-desc, .hero-actions',
    { opacity: 0, y: 14 },
    { opacity: 1, y: 0, duration: 0.5, ease: 'power3.out', stagger: 0.07, delay: 0.18 }
  );

  document.querySelectorAll('#about h2, #skills h2, #projects h2, #experience h3').forEach((heading) => {
    gsap.fromTo(heading,
      { opacity: 0, y: 24 },
      {
        opacity: 1,
        y: 0,
        duration: 0.72,
        ease: 'power3.out',
        scrollTrigger: { trigger: heading, start: 'top 86%', once: true },
      }
    );
  });

  document.querySelectorAll('.about-text').forEach((para, i) => {
    clearReveal(para);
    gsap.fromTo(para,
      { opacity: 0, y: 18 },
      {
        opacity: 1,
        y: 0,
        duration: 0.6,
        ease: 'power3.out',
        delay: i * 0.1,
        scrollTrigger: { trigger: para, start: 'top 88%', once: true },
      }
    );
  });

  const projectsHdr = document.querySelectorAll('.projects-header .label, .projects-header .btn-ghost');
  projectsHdr.forEach(clearReveal);
  if (projectsHdr.length) {
    gsap.fromTo(projectsHdr,
      { opacity: 0, y: 12 },
      {
        opacity: 1,
        y: 0,
        duration: 0.5,
        ease: 'power3.out',
        stagger: 0.08,
        scrollTrigger: { trigger: '.projects-header', start: 'top 85%', once: true },
      }
    );
  }

  const skillGroups = document.querySelectorAll('.skill-group');
  skillGroups.forEach(clearReveal);
  if (skillGroups.length) {
    gsap.fromTo(skillGroups,
      { opacity: 0, y: 24, scale: 0.98 },
      {
        opacity: 1,
        y: 0,
        scale: 1,
        duration: 0.55,
        ease: 'power3.out',
        stagger: { amount: 0.38, from: 'start' },
        scrollTrigger: { trigger: '#skills .skills-grid', start: 'top 84%', once: true },
      }
    );
  }

  document.querySelectorAll('.project-item').forEach((item, i) => {
    clearReveal(item);
    gsap.fromTo(item,
      { opacity: 0, x: -20 },
      {
        opacity: 1,
        x: 0,
        duration: 0.6,
        ease: 'power3.out',
        delay: i * 0.07,
        scrollTrigger: { trigger: item, start: 'top 86%', once: true },
      }
    );
  });

  document.querySelectorAll('.timeline-item').forEach((item, i) => {
    clearReveal(item);
    gsap.fromTo(item,
      { opacity: 0, x: -18 },
      {
        opacity: 1,
        x: 0,
        duration: 0.55,
        ease: 'power3.out',
        delay: (i % 3) * 0.09,
        scrollTrigger: {
          trigger: item,
          start: 'top 88%',
          once: true,
          onEnter: () => item.classList.add('in-view'),
        },
      }
    );
  });

  const photoFrame = document.querySelector('.photo-frame');
  if (photoFrame) {
    clearReveal(photoFrame);
    ScrollTrigger.create({
      trigger: photoFrame,
      start: 'top 82%',
      once: true,
      onEnter: () => photoFrame.classList.add('in-view'),
    });
  }

  const contactH = document.getElementById('contactHeading');
  if (contactH) {
    gsap.fromTo(contactH,
      { opacity: 0, y: 26 },
      {
        opacity: 1,
        y: 0,
        duration: 0.85,
        ease: 'power3.out',
        scrollTrigger: { trigger: contactH, start: 'top 84%', once: true },
      }
    );
  }

  const contactSub = document.querySelector('.contact-sub');
  if (contactSub) {
    clearReveal(contactSub);
    gsap.fromTo(contactSub,
      { opacity: 0, y: 14 },
      {
        opacity: 1,
        y: 0,
        duration: 0.55,
        ease: 'power3.out',
        scrollTrigger: { trigger: '#contact', start: 'top 78%', once: true },
      }
    );
  }

  gsap.fromTo('footer .footer-inner',
    { opacity: 0, y: 14 },
    {
      opacity: 1,
      y: 0,
      duration: 0.55,
      ease: 'power3.out',
      scrollTrigger: { trigger: 'footer', start: 'top 94%', once: true },
    }
  );

  if (window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
    document.querySelectorAll('.btn-primary[data-magnetic], .btn-ghost[data-magnetic]').forEach((el) => {
      const strength = el.classList.contains('btn-primary') ? 0.32 : 0.2;
      let rect = null;

      el.addEventListener('mouseenter', () => { rect = el.getBoundingClientRect(); }, { passive: true });
      el.addEventListener('mousemove', (e) => {
        if (!rect) rect = el.getBoundingClientRect();
        const cx = rect.left + rect.width * 0.5;
        const cy = rect.top + rect.height * 0.5;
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

  ScrollTrigger.refresh();
})();


/* ============================================================
   CASE STUDY MODAL — safe DOM rendering + focus management
   ============================================================ */
(function initCaseStudyModal() {
  const modal = document.getElementById('caseModal');
  if (!modal) return;

  const panel = modal.querySelector('.case-modal-panel');
  const backdrop = document.getElementById('caseModalBackdrop');
  const closeBtn = document.getElementById('caseModalClose');
  const eyebrowEl = document.getElementById('caseModalEyebrow');
  const titleEl = document.getElementById('caseModalTitle');
  const subEl = document.getElementById('caseModalSub');
  const metricsEl = document.getElementById('caseModalMetrics');
  const bodyEl = document.getElementById('caseModalBody');
  const tagsEl = document.getElementById('caseModalTags');

  let lastFocusedEl = null;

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

  function makeEl(tag, className, text) {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (text !== undefined) el.textContent = text;
    return el;
  }

  function openModal(key, triggerEl) {
    const data = CASES[key];
    if (!data) return;

    lastFocusedEl = triggerEl || document.activeElement;
    eyebrowEl.textContent = data.eyebrow;
    titleEl.textContent = data.title;
    subEl.textContent = data.sub;

    const metricNodes = data.metrics.map((m) => {
      const card = makeEl('div', 'case-metric');
      card.append(
        makeEl('div', 'case-metric-val serif', m.val),
        makeEl('div', 'case-metric-lbl', m.label)
      );
      return card;
    });
    metricsEl.replaceChildren(...metricNodes);

    const list = document.createElement('ul');
    data.points.forEach((p) => list.appendChild(makeEl('li', '', p)));
    bodyEl.replaceChildren(list);

    tagsEl.replaceChildren(...data.tags.map((t) => makeEl('span', 'project-tag', t)));

    modal.classList.add('open');
    modal.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
    if (window.__lenisInstance) window.__lenisInstance.stop();
    if (panel) panel.scrollTop = 0;
    if (closeBtn) closeBtn.focus({ preventScroll: true });
  }

  function closeModal() {
    if (!modal.classList.contains('open')) return;
    modal.classList.remove('open');
    modal.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
    if (window.__lenisInstance) {
      window.__lenisInstance.start();
      window.__lenisInstance.resize();
    }
    if (window.location.hash && window.location.hash.startsWith('#case-')) {
      history.replaceState(null, '', `${window.location.pathname}${window.location.search}#projects`);
    }
    if (lastFocusedEl instanceof HTMLElement) {
      lastFocusedEl.focus({ preventScroll: true });
      lastFocusedEl = null;
    }
  }

  function openFromHash() {
    const hash = window.location.hash || '';
    if (!hash.startsWith('#case-')) return;
    const key = hash.slice('#case-'.length);
    if (CASES[key]) openModal(key, null);
  }

  document.querySelectorAll('.project-item[data-case]').forEach((card) => {
    card.addEventListener('click', (e) => {
      e.preventDefault();
      openModal(card.dataset.case, card);
    });
  });

  if (closeBtn) closeBtn.addEventListener('click', closeModal);
  if (backdrop) backdrop.addEventListener('click', closeModal);
  document.addEventListener('keydown', (e) => {
    if (!modal.classList.contains('open')) return;
    if (e.key === 'Escape') {
      closeModal();
    } else if (panel) {
      trapFocusWithin(panel, e);
    }
  });
  window.addEventListener('hashchange', openFromHash);
  openFromHash();
})();
