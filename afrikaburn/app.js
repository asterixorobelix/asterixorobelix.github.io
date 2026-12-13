/* ================================================================
   AfrikaBurn Companion — interactions, event calendar & attribution
   ================================================================ */

(function () {
  'use strict';

  /* ---------- Event & Guide Config (mirrors EventConfig.kt) ---------- */
  // Separate upcoming event dates from bundled guide archive year so old data
  // is never relabelled automatically. Dates are evaluated in South African
  // Standard Time (SAST, UTC+2) without inventing a gate opening hour.
  const MS_PER_DAY = 86400000;
  const SAST_OFFSET_MS = 2 * 3600 * 1000;

  const EVENT_CONFIG = Object.freeze({
    eventYear: 2027,
    guideYear: 2026,
    dateRangeLabel: '26 April – 2 May 2027',
    startDay: Math.floor(Date.UTC(2027, 3, 26) / MS_PER_DAY),
    endDay: Math.floor(Date.UTC(2027, 4, 2) / MS_PER_DAY), // inclusive (7 days)
  });

  function getSastDayNumber(nowMs) {
    const sast = new Date(nowMs + SAST_OFFSET_MS);
    return Math.floor(
      Date.UTC(sast.getUTCFullYear(), sast.getUTCMonth(), sast.getUTCDate()) / MS_PER_DAY
    );
  }

  /* ---------- Store Attribution & Contextual Copy ---------- */
  const IOS_APP_ID = '6744274489';
  const IOS_PROVIDER_TOKEN = '119029210';
  const ANDROID_PACKAGE_ID = 'io.asterixorobelix.afrikaburn';

  const DEFAULT_ATTRIBUTION = Object.freeze({
    campaign: 'ab27_web',
    source: 'afrikaburn_web',
    medium: 'landing',
    variant: 'default',
  });

  // Strict allowlist matching ShareUrls.kt plus confirmed organiser placement (ab27_org).
  // Arbitrary query parameters, GPS coordinates, user text and identifiers are ignored.
  const CAMPAIGN_ALLOWLIST = Object.freeze({
    survival_kit_share: Object.freeze({
      campaign: 'ab27_kit',
      source: 'app_share',
      medium: 'share',
      variant: 'kit',
    }),
    directions_share: Object.freeze({
      campaign: 'ab27_share',
      source: 'app_share',
      medium: 'share',
      variant: 'directions',
    }),
    app_qr: Object.freeze({
      campaign: 'ab27_share',
      source: 'qr',
      medium: 'qr',
      variant: 'qr',
    }),
    app_share: Object.freeze({
      campaign: 'ab27_share',
      source: 'app_share',
      medium: 'share',
      variant: 'default',
    }),
    home_share: Object.freeze({
      campaign: 'ab27_share',
      source: 'app_share',
      medium: 'share',
      variant: 'default',
    }),
    more_share: Object.freeze({
      campaign: 'ab27_share',
      source: 'app_share',
      medium: 'share',
      variant: 'default',
    }),
    onboarding_share: Object.freeze({
      campaign: 'ab27_share',
      source: 'app_share',
      medium: 'share',
      variant: 'default',
    }),
    project_share: Object.freeze({
      campaign: 'ab27_share',
      source: 'app_share',
      medium: 'share',
      variant: 'default',
    }),
    my_burn_share: Object.freeze({
      campaign: 'ab27_share',
      source: 'app_share',
      medium: 'share',
      variant: 'default',
    }),
    pin_share: Object.freeze({
      campaign: 'ab27_share',
      source: 'app_share',
      medium: 'share',
      variant: 'default',
    }),
    ab27_kit: Object.freeze({
      campaign: 'ab27_kit',
      source: 'app_share',
      medium: 'share',
      variant: 'kit',
    }),
    ab27_share: Object.freeze({
      campaign: 'ab27_share',
      source: 'app_share',
      medium: 'share',
      variant: 'default',
    }),
    ab27_org: Object.freeze({
      campaign: 'ab27_org',
      source: 'afrikaburn_org',
      medium: 'referral',
      variant: 'default',
    }),
    ab27_budget: Object.freeze({
      campaign: 'ab27_budget',
      source: 'afrikaburn_web',
      medium: 'budget',
      variant: 'default',
    }),
    ab27_web: DEFAULT_ATTRIBUTION,
  });

  const BUDGET_SHARE_ATTRIBUTION = Object.freeze({
    campaign: 'ab27_budget',
    source: 'budget_share',
    medium: 'share',
    variant: 'default',
  });

  function resolveAttribution(search) {
    try {
      const params = new URLSearchParams(search || '');
      const rawCampaign = (params.get('utm_campaign') || '').trim().toLowerCase();
      const rawMedium = (params.get('utm_medium') || '').trim().toLowerCase();
      if (rawCampaign === 'ab27_budget' && rawMedium === 'share') {
        return BUDGET_SHARE_ATTRIBUTION;
      }
      if (Object.prototype.hasOwnProperty.call(CAMPAIGN_ALLOWLIST, rawCampaign)) {
        return CAMPAIGN_ALLOWLIST[rawCampaign];
      }
    } catch (_) {
      // Fall back to default attribution if URLSearchParams fails.
    }
    return DEFAULT_ATTRIBUTION;
  }

  function buildIosStoreUrl(attr) {
    return (
      `https://apps.apple.com/app/apple-store/id${IOS_APP_ID}` +
      `?pt=${IOS_PROVIDER_TOKEN}&ct=${attr.campaign}&mt=8`
    );
  }

  function buildPlayStoreUrl(attr) {
    const referrer =
      `utm_source=${attr.source}&utm_medium=${attr.medium}&utm_campaign=${attr.campaign}`;
    return (
      `https://play.google.com/store/apps/details?id=${ANDROID_PACKAGE_ID}` +
      `&utm_source=${attr.source}` +
      `&utm_campaign=${attr.campaign}` +
      `&referrer=${encodeURIComponent(referrer)}`
    );
  }

  function applyStoreLinks(attr) {
    const iosUrl = buildIosStoreUrl(attr);
    const playUrl = buildPlayStoreUrl(attr);
    document.querySelectorAll('a[data-store="ios"]').forEach((link) => {
      link.setAttribute('href', iosUrl);
    });
    document.querySelectorAll('a[data-store="android"]').forEach((link) => {
      link.setAttribute('href', playUrl);
    });
  }

  function setHeroTitleLines(firstLine, secondLinePrefix, italicWord) {
    const titleEl = document.getElementById('hero-title');
    if (!titleEl) return;
    titleEl.textContent = '';

    const line1 = document.createElement('span');
    line1.className = 'line';
    line1.textContent = firstLine;

    const line2 = document.createElement('span');
    line2.className = 'line';
    if (secondLinePrefix) {
      line2.appendChild(document.createTextNode(secondLinePrefix + ' '));
    }
    const em = document.createElement('em');
    em.textContent = italicWord;
    line2.appendChild(em);

    titleEl.appendChild(line1);
    titleEl.appendChild(document.createTextNode(' '));
    titleEl.appendChild(line2);
  }

  function applyContextVariant(variant) {
    const heroEl = document.getElementById('top');
    const contextEl = document.getElementById('hero-context');
    const ledeEl = document.getElementById('hero-lede');
    const noteEl = document.getElementById('hero-note');

    if (variant === 'kit') {
      if (contextEl) {
        contextEl.textContent = 'A campmate shared their packing list · Make your own';
        contextEl.hidden = false;
      }
      setHeroTitleLines('Pack for', 'AfrikaBurn', '2027');
      if (ledeEl) {
        ledeEl.textContent =
          'Build your own packing checklist, track what is left to pack, and share it with campmates before you lose signal. Explore the 2026 map and guide anytime.';
      }
      if (noteEl) {
        noteEl.textContent =
          'Free · Offline-ready · Start your own list in the app (shared links do not import a campmate’s list)';
      }
      return;
    }

    if (variant === 'directions') {
      if (contextEl) {
        contextEl.textContent = 'Offline driving directions · Tankwa Karoo';
        contextEl.hidden = false;
      }
      setHeroTitleLines('Get to Tankwa', 'Town', 'offline');
      if (ledeEl) {
        ledeEl.textContent =
          'Driving directions from Cape Town, Ceres and Calvinia, fuel-stop notes and coordinates are built in and work without signal. Explore the 2026 map and guide anytime.';
      }
      if (noteEl) {
        noteEl.textContent =
          'Free · Offline-ready · Driving notes live inside the app (shared links do not import a custom route)';
      }
      return;
    }

    if (variant === 'qr') {
      if (heroEl) heroEl.classList.add('hero--qr');
      if (contextEl) {
        contextEl.textContent = 'AfrikaBurn Companion · Quick download';
        contextEl.hidden = false;
      }
      setHeroTitleLines('Download', 'AfrikaBurn', 'Companion');
      if (ledeEl) {
        ledeEl.textContent =
          'Free offline companion for AfrikaBurn 2027 — packing checklist, driving directions, and the 2026 map and guide archive.';
      }
      if (noteEl) {
        noteEl.textContent = 'Free · No ads · No accounts · Works without signal';
      }
    }
  }

  const activeAttribution = resolveAttribution(window.location.search);
  applyStoreLinks(activeAttribution);
  applyContextVariant(activeAttribution.variant);

  /* ---------- Reveal on scroll ---------- */
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            e.target.classList.add('in');
            io.unobserve(e.target);
          }
        }
      },
      { threshold: 0.12 }
    );
    document.querySelectorAll('.reveal').forEach((el) => io.observe(el));
  } else {
    document.querySelectorAll('.reveal').forEach((el) => el.classList.add('in'));
  }

  /* ---------- Event Date State & SAST Calendar Countdown ---------- */
  const eyebrowEl = document.getElementById('cd-eyebrow');
  const titleEl = document.getElementById('cd-title');
  const statusWrapEl = document.getElementById('cd-status');
  const statusTextEl = document.getElementById('cd-status-text');
  const daysWrapEl = document.getElementById('cd');
  const dEl = document.getElementById('cd-d');
  const dLabelEl = document.getElementById('cd-d-label');

  let countdownTimer = null;

  function setCountdownHeading(prefix, italicText, suffix) {
    if (!titleEl) return;
    titleEl.textContent = '';
    if (prefix) titleEl.appendChild(document.createTextNode(prefix));
    const em = document.createElement('em');
    em.className = 'accent-em';
    em.textContent = italicText;
    titleEl.appendChild(em);
    if (suffix) titleEl.appendChild(document.createTextNode(suffix));
  }

  function applyAfterEventHero() {
    if (activeAttribution.variant !== 'default') return;
    setHeroTitleLines('Explore the', `${EVENT_CONFIG.guideYear}`, 'archive');
    const ledeEl = document.getElementById('hero-lede');
    if (ledeEl) {
      ledeEl.textContent =
        `AfrikaBurn ${EVENT_CONFIG.eventYear} has wrapped. Browse the bundled ${EVENT_CONFIG.guideYear} map and guide offline or keep your packing list ready for next time.`;
    }
    document.title = `Explore the ${EVENT_CONFIG.guideYear} archive — AfrikaBurn Companion`;
  }

  function renderEventState(nowMs) {
    const todaySast = getSastDayNumber(nowMs);

    if (todaySast < EVENT_CONFIG.startDay) {
      const daysLeft = EVENT_CONFIG.startDay - todaySast;
      if (eyebrowEl) {
        eyebrowEl.textContent = `Countdown · AfrikaBurn ${EVENT_CONFIG.eventYear} (SAST)`;
      }
      setCountdownHeading('Tankwa Town gathers ', EVENT_CONFIG.dateRangeLabel, '.');
      if (daysWrapEl) daysWrapEl.hidden = false;
      if (statusWrapEl) statusWrapEl.hidden = true;
      if (dEl) dEl.textContent = String(daysLeft);
      if (dLabelEl) dLabelEl.textContent = daysLeft === 1 ? 'Day to go' : 'Days to go';
      return 'before';
    }

    if (countdownTimer) {
      clearInterval(countdownTimer);
      countdownTimer = null;
    }

    if (daysWrapEl) daysWrapEl.hidden = true;
    if (statusWrapEl) statusWrapEl.hidden = false;

    if (todaySast <= EVENT_CONFIG.endDay) {
      const eventDay = todaySast - EVENT_CONFIG.startDay + 1;
      const totalDays = EVENT_CONFIG.endDay - EVENT_CONFIG.startDay + 1;
      if (eyebrowEl) {
        eyebrowEl.textContent = `Day ${eventDay} of ${totalDays} · AfrikaBurn ${EVENT_CONFIG.eventYear} (SAST)`;
      }
      setCountdownHeading(`AfrikaBurn ${EVENT_CONFIG.eventYear} is `, 'underway', '.');
      if (statusTextEl) {
        statusTextEl.textContent =
          `${EVENT_CONFIG.dateRangeLabel} (South African time). Download before losing signal on the R355 — your packing checklist, driving directions and the bundled ${EVENT_CONFIG.guideYear} guide archive work completely offline.`;
      }
      return 'during';
    }

    if (eyebrowEl) {
      eyebrowEl.textContent = `AfrikaBurn ${EVENT_CONFIG.eventYear} · Concluded (SAST)`;
    }
    setCountdownHeading(`AfrikaBurn ${EVENT_CONFIG.eventYear} `, 'has wrapped', '.');
    if (statusTextEl) {
      statusTextEl.textContent =
        `${EVENT_CONFIG.dateRangeLabel} (South African time). Browse the bundled ${EVENT_CONFIG.guideYear} map and guide archive offline or keep your Survival Kit ready for the next burn.`;
    }
    applyAfterEventHero();
    return 'after';
  }

  if (renderEventState(Date.now()) === 'before') {
    countdownTimer = setInterval(() => {
      renderEventState(Date.now());
    }, 60000);
  }

  /* ---------- Hero dust particles ---------- */
  const canvas = document.getElementById('dust');
  const prefersReducedMotion =
    window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (canvas && !prefersReducedMotion) {
    const ctx = canvas.getContext('2d');
    if (ctx) {
      let W = 0;
      let H = 0;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const particles = [];
      const N = 55;

      function resize() {
        const r = canvas.getBoundingClientRect();
        W = r.width;
        H = r.height;
        canvas.width = W * dpr;
        canvas.height = H * dpr;
        canvas.style.width = W + 'px';
        canvas.style.height = H + 'px';
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      }
      resize();
      window.addEventListener('resize', resize);

      for (let i = 0; i < N; i++) {
        particles.push({
          x: Math.random() * 1200,
          y: Math.random() * 800,
          r: 0.6 + Math.random() * 2.2,
          vx: 0.15 + Math.random() * 0.5,
          vy: -0.05 + Math.random() * 0.1,
          a: 0.1 + Math.random() * 0.35,
        });
      }

      function draw() {
        ctx.clearRect(0, 0, W, H);
        for (const p of particles) {
          p.x += p.vx;
          p.y += p.vy + Math.sin(p.x * 0.01) * 0.08;
          if (p.x > W + 10) p.x = -10;
          if (p.y < -10) p.y = H + 10;
          if (p.y > H + 10) p.y = -10;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fillStyle = `oklch(0.85 0.08 60 / ${p.a * 0.7})`;
          ctx.fill();
        }
        requestAnimationFrame(draw);
      }
      draw();
    }
  }

  /* ---------- Hero parallax ---------- */
  if (!prefersReducedMotion) {
    const heroTitle = document.querySelector('.hero-title');
    const heroPhoto = document.querySelector('.hero-photo');
    window.addEventListener(
      'scroll',
      () => {
        const y = window.scrollY;
        if (heroPhoto) {
          heroPhoto.style.transform = `translateY(${y * 0.25}px) scale(${1 + y * 0.0003})`;
        }
        if (heroTitle) heroTitle.style.transform = `translateY(${y * 0.08}px)`;
      },
      { passive: true }
    );
  }

  /* ---------- Phone slider ---------- */
  const slider = document.getElementById('phone-slider');
  const dots = document.querySelectorAll('#phone-dots .phone-dot');
  const listItems = document.querySelectorAll('#exp-list li');
  let current = 0;
  let autoTimer;

  function go(i, { manual = false } = {}) {
    current = (i + 3) % 3;
    if (slider) slider.style.transform = `translateX(${-current * 100}%)`;
    dots.forEach((d) => d.classList.toggle('on', Number(d.dataset.idx) === current));
    listItems.forEach((li) => li.classList.toggle('on', Number(li.dataset.idx) === current));
    if (manual && !prefersReducedMotion) resetAuto();
  }

  function resetAuto() {
    if (prefersReducedMotion) return;
    clearInterval(autoTimer);
    autoTimer = setInterval(() => go(current + 1), 4200);
  }

  dots.forEach((d) => d.addEventListener('click', () => go(Number(d.dataset.idx), { manual: true })));
  listItems.forEach((li) => {
    li.addEventListener('click', () => go(Number(li.dataset.idx), { manual: true }));
    li.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        go(Number(li.dataset.idx), { manual: true });
      }
    });
  });

  let sx = null;
  const phoneEl = document.querySelector('.phone');
  if (phoneEl) {
    phoneEl.addEventListener(
      'touchstart',
      (e) => {
        sx = e.touches[0].clientX;
      },
      { passive: true }
    );
    phoneEl.addEventListener('touchend', (e) => {
      if (sx == null) return;
      const dx = e.changedTouches[0].clientX - sx;
      if (Math.abs(dx) > 40) go(current + (dx < 0 ? 1 : -1), { manual: true });
      sx = null;
    });
  }

  const expSection = document.getElementById('experience');
  if (expSection && 'IntersectionObserver' in window && !prefersReducedMotion) {
    const expIo = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) resetAuto();
          else clearInterval(autoTimer);
        }
      },
      { threshold: 0.25 }
    );
    expIo.observe(expSection);
  }

  /* ---------- Interactive map: pan + zoom ---------- */
  const mapwrap = document.getElementById('mapwrap');
  const mapImg = mapwrap && mapwrap.querySelector('.map-img');
  if (mapwrap && mapImg) {
    let scale = 1;
    let tx = 0;
    let ty = 0;
    let panning = false;
    let startX = 0;
    let startY = 0;
    let stx = 0;
    let sty = 0;
    const MIN = 1;
    const MAX = 5;

    function apply() {
      mapImg.style.transform = `translate(${tx}px, ${ty}px) scale(${scale})`;
    }
    function clampPan() {
      const r = mapwrap.getBoundingClientRect();
      const maxX = r.width * (scale - 1);
      const maxY = r.height * (scale - 1);
      tx = Math.max(-maxX, Math.min(0, tx));
      ty = Math.max(-maxY, Math.min(0, ty));
    }

    function zoomAt(factor, cx, cy) {
      const r = mapwrap.getBoundingClientRect();
      const px = cx - r.left;
      const py = cy - r.top;
      const prev = scale;
      scale = Math.max(MIN, Math.min(MAX, scale * factor));
      const k = scale / prev;
      tx = px - (px - tx) * k;
      ty = py - (py - ty) * k;
      clampPan();
      apply();
    }

    mapwrap.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        zoomAt(e.deltaY < 0 ? 1.12 : 1 / 1.12, e.clientX, e.clientY);
      },
      { passive: false }
    );

    mapwrap.addEventListener('pointerdown', (e) => {
      if (e.target.closest('.map-zoom') || e.target.closest('.map-caption')) return;
      panning = true;
      mapwrap.classList.add('panning');
      mapwrap.setPointerCapture(e.pointerId);
      startX = e.clientX;
      startY = e.clientY;
      stx = tx;
      sty = ty;
    });
    mapwrap.addEventListener('pointermove', (e) => {
      if (!panning) return;
      tx = stx + (e.clientX - startX);
      ty = sty + (e.clientY - startY);
      clampPan();
      apply();
    });
    const endPan = (e) => {
      if (!panning) return;
      panning = false;
      mapwrap.classList.remove('panning');
      try {
        mapwrap.releasePointerCapture(e.pointerId);
      } catch (_) {}
    };
    mapwrap.addEventListener('pointerup', endPan);
    mapwrap.addEventListener('pointercancel', endPan);

    const zi = document.getElementById('zoom-in');
    const zo = document.getElementById('zoom-out');
    const zr = document.getElementById('zoom-reset');
    const centerZoom = (f) => {
      const r = mapwrap.getBoundingClientRect();
      zoomAt(f, r.left + r.width / 2, r.top + r.height / 2);
    };
    if (zi) zi.addEventListener('click', () => centerZoom(1.3));
    if (zo) zo.addEventListener('click', () => centerZoom(1 / 1.3));
    if (zr)
      zr.addEventListener('click', () => {
        scale = 1;
        tx = 0;
        ty = 0;
        apply();
      });

    mapwrap.addEventListener('dblclick', (e) => {
      if (e.target.closest('.map-zoom')) return;
      zoomAt(scale < 2.5 ? 1.8 : 1 / 1.8, e.clientX, e.clientY);
    });

    mapwrap.addEventListener('keydown', (e) => {
      const step = 48;
      if (e.key === '+' || e.key === '=') {
        e.preventDefault();
        centerZoom(1.3);
      } else if (e.key === '-' || e.key === '_') {
        e.preventDefault();
        centerZoom(1 / 1.3);
      } else if (e.key === '0') {
        e.preventDefault();
        scale = 1;
        tx = 0;
        ty = 0;
        apply();
      } else if (scale > 1 && ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) {
        e.preventDefault();
        if (e.key === 'ArrowLeft') tx += step;
        if (e.key === 'ArrowRight') tx -= step;
        if (e.key === 'ArrowUp') ty += step;
        if (e.key === 'ArrowDown') ty -= step;
        clampPan();
        apply();
      }
    });
  }

  /* ---------- FAQ accordion ---------- */
  document.querySelectorAll('#faq-list .faq-item').forEach((item) => {
    const btn = item.querySelector('.faq-q');
    if (!btn) return;
    btn.setAttribute('aria-expanded', item.classList.contains('open') ? 'true' : 'false');
    btn.addEventListener('click', () => {
      const wasOpen = item.classList.contains('open');
      document.querySelectorAll('#faq-list .faq-item').forEach((i) => {
        i.classList.remove('open');
        const q = i.querySelector('.faq-q');
        if (q) q.setAttribute('aria-expanded', 'false');
      });
      if (!wasOpen) {
        item.classList.add('open');
        btn.setAttribute('aria-expanded', 'true');
      }
    });
  });

  /* ---------- Smooth scroll for nav ---------- */
  document.querySelectorAll('a[href^="#"]').forEach((a) => {
    a.addEventListener('click', (e) => {
      const id = a.getAttribute('href');
      if (!id || id.length <= 1) return;
      const el = document.querySelector(id);
      if (!el) return;
      e.preventDefault();
      el.scrollIntoView({ behavior: prefersReducedMotion ? 'auto' : 'smooth', block: 'start' });
    });
  });
})();
