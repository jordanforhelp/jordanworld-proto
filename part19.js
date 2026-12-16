document.addEventListener('DOMContentLoaded', () => {
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const isTouchDevice = window.matchMedia('(hover: none), (pointer: coarse)').matches;
  const bootSplash = document.getElementById('bootSplash');
  let startSmoothSnowfall = null;

  /* ==========================================================================
     0. Self-Minimizing Boot Splash (Hides CSS/Font Warmup -> Zero Snow Lag)
     ========================================================================== */
  const dismissBootSplash = () => {
    if (!bootSplash || bootSplash.dataset.dismissed === '1') return;
    bootSplash.dataset.dismissed = '1';

    window.requestAnimationFrame(() => {
      bootSplash.classList.add('is-minimizing');
      if (typeof startSmoothSnowfall === 'function') {
        startSmoothSnowfall();
      }
      window.setTimeout(() => {
        bootSplash.hidden = true;
      }, prefersReducedMotion ? 180 : 680);
    });
  };

  /* ==========================================================================
     1. Navigation, Smooth Scroll & Flash-Free ScrollSpy
     ========================================================================== */
  const header = document.querySelector('.header');
  const progressBar = document.querySelector('.scroll-progress-bar');
  const scrollDots = document.querySelectorAll('.scroll-dot');
  const navLinks = document.querySelectorAll('.nav-menu .nav-link');
  const sections = Array.from(document.querySelectorAll('section[id]'));

  let activeSectionId = 'hero';
  let lockedSectionId = null;
  let lockedTargetY = 0;
  let lockStartedAt = 0;
  let scrollIdleTimer = null;
  let maxLockTimer = null;
  let lastScrollY = window.scrollY || window.pageYOffset || 0;

  const applyActiveNav = (sectionId) => {
    activeSectionId = sectionId;
    scrollDots.forEach((dot) => {
      dot.classList.toggle('active', dot.getAttribute('data-section') === sectionId);
    });
    navLinks.forEach((link) => {
      link.classList.toggle('active', link.getAttribute('data-scroll-target') === `#${sectionId}`);
    });
  };

  const computeScrollSpySection = () => {
    const scrollY = window.scrollY || window.pageYOffset;
    const viewportH = window.innerHeight;
    const docH = document.documentElement.scrollHeight;

    // If reached the bottom of the page, highlight the final section
    if (viewportH + scrollY >= docH - 6 && sections.length > 0) {
      return sections[sections.length - 1].getAttribute('id');
    }

    const checkPos = scrollY + viewportH * 0.35;
    let detected = sections[0]?.getAttribute('id') || 'hero';

    for (let i = 0; i < sections.length; i++) {
      const sec = sections[i];
      const top = sec.getBoundingClientRect().top + scrollY;
      const height = sec.offsetHeight;
      if (checkPos >= top && checkPos < top + height) {
        detected = sec.getAttribute('id');
        break;
      }
    }
    return detected;
  };

  const releaseScrollLock = () => {
    if (!lockedSectionId) return;
    lockedSectionId = null;
    if (scrollIdleTimer) {
      window.clearTimeout(scrollIdleTimer);
      scrollIdleTimer = null;
    }
    if (maxLockTimer) {
      window.clearTimeout(maxLockTimer);
      maxLockTimer = null;
    }
  };

  const updateScrollState = () => {
    const scrollY = Math.max(0, window.scrollY || window.pageYOffset);
    const deltaY = scrollY - lastScrollY;
    lastScrollY = scrollY;

    if (header) {
      header.classList.toggle('scrolled', scrollY > 36);

      const mobileNavOpen = document.querySelector('.nav-menu')?.classList.contains('active');
      if (mobileNavOpen || scrollY <= 90) {
        header.classList.remove('header-hidden');
      } else if (!lockedSectionId) {
        if (deltaY > 6 && scrollY > 110) {
          header.classList.add('header-hidden');
        } else if (deltaY < -4) {
          header.classList.remove('header-hidden');
        }
      }
    }

    if (progressBar) {
      const docHeight = document.documentElement.scrollHeight - window.innerHeight;
      const pct = docHeight > 0 ? Math.min(100, Math.max(0, (scrollY / docHeight) * 100)) : 0;
      progressBar.style.width = `${pct}%`;
    }

    if (lockedSectionId) {
      // Keep destination highlighted cleanly without flashing intermediate sections
      if (activeSectionId !== lockedSectionId) {
        applyActiveNav(lockedSectionId);
      }
      if (scrollIdleTimer) window.clearTimeout(scrollIdleTimer);
      scrollIdleTimer = window.setTimeout(() => {
        if (Math.abs((window.scrollY || window.pageYOffset) - lockedTargetY) <= 80) {
          releaseScrollLock();
        }
      }, 220);
      return;
    }

    const detected = computeScrollSpySection();
    if (detected !== activeSectionId) {
      applyActiveNav(detected);
    }
  };

  const scrollToTarget = (selector) => {
    const target = document.querySelector(selector);
    if (!target) return;

    const targetId = selector.replace('#', '');
    header?.classList.remove('header-hidden');
    const headerOffset = targetId === 'hero' || targetId === 'how-we-work' ? 0 : header?.offsetHeight || 74;
    const currentY = window.scrollY || window.pageYOffset;
    const maxScrollY = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
    const destY = Math.min(maxScrollY, Math.max(0, target.getBoundingClientRect().top + currentY - headerOffset));

    if (prefersReducedMotion) {
      applyActiveNav(targetId);
      window.scrollTo({ top: destY, behavior: 'auto' });
      return;
    }

    lockedTargetY = destY;
    lockedSectionId = targetId;
    lockStartedAt = performance.now();
    applyActiveNav(targetId);

    if (scrollIdleTimer) window.clearTimeout(scrollIdleTimer);
    if (maxLockTimer) window.clearTimeout(maxLockTimer);
    maxLockTimer = window.setTimeout(() => {
      releaseScrollLock();
    }, 2600);

    window.scrollTo({ top: destY, behavior: 'smooth' });
  };

  // Release programmatic scroll lock immediately if user manually takes over scrolling
  ['wheel', 'touchstart'].forEach((evt) => {
    window.addEventListener(
      evt,
      () => {
        if (lockedSectionId) releaseScrollLock();
      },
      { passive: true }
    );
  });

  if ('onscrollend' in window) {
    window.addEventListener(
      'scrollend',
      () => {
        if (lockedSectionId && performance.now() - lockStartedAt > 120) {
          const target = lockedSectionId;
          releaseScrollLock();
          applyActiveNav(target);
        }
      },
      { passive: true }
    );
  }

  document.querySelectorAll('[data-scroll-target]').forEach((trigger) => {
    trigger.addEventListener('click', () => {
      const dest = trigger.getAttribute('data-scroll-target');
      if (dest) scrollToTarget(dest);
    });
  });

  window.addEventListener('scroll', updateScrollState, { passive: true });
  updateScrollState();

  /* ==========================================================================
     2. Mobile Navigation Drawer
     ========================================================================== */
  const mobileToggle = document.querySelector('.mobile-toggle');
  const navMenu = document.querySelector('.nav-menu');

  const closeMobileMenu = () => {
    if (!mobileToggle || !navMenu) return;
    mobileToggle.classList.remove('active');
    mobileToggle.setAttribute('aria-expanded', 'false');
    navMenu.classList.remove('active');
    document.body.classList.remove('no-scroll');
  };

  if (mobileToggle && navMenu) {
    mobileToggle.addEventListener('click', () => {
      const open = navMenu.classList.toggle('active');
      mobileToggle.classList.toggle('active', open);
      mobileToggle.setAttribute('aria-expanded', String(open));
      document.body.classList.toggle('no-scroll', open);
    });

    navMenu.querySelectorAll('.nav-link').forEach((link) => {
      link.addEventListener('click', closeMobileMenu);
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && navMenu.classList.contains('active')) {
        closeMobileMenu();
        mobileToggle.focus();
      }
    });
  }

  /* ==========================================================================
     3. Snappy Custom Follower Cursor (Desktop Fine Pointer Only)
     ========================================================================== */
  const cursor = document.getElementById('customCursor');
  const cursorDot = cursor?.querySelector('.cursor-dot');
  const cursorRing = cursor?.querySelector('.cursor-ring');

  if (cursor && cursorDot && cursorRing && !isTouchDevice && !prefersReducedMotion) {
    let mouseX = 0;
    let mouseY = 0;
    let ringX = 0;
    let ringY = 0;
    let dotX = 0;
    let dotY = 0;
    let initialized = false;

    document.addEventListener('mousemove', (e) => {
      mouseX = e.clientX;
      mouseY = e.clientY;
      if (!initialized) {
        dotX = ringX = mouseX;
        dotY = ringY = mouseY;
        cursor.style.opacity = '1';
        initialized = true;
      }
    });

    const animateCursor = () => {
      if (initialized) {
        dotX += (mouseX - dotX) * 0.85;
        dotY += (mouseY - dotY) * 0.85;
        ringX += (mouseX - ringX) * 0.38;
        ringY += (mouseY - ringY) * 0.38;

        cursorDot.style.transform = `translate3d(${dotX}px, ${dotY}px, 0) translate(-50%, -50%)`;
        cursorRing.style.transform = `translate3d(${ringX}px, ${ringY}px, 0) translate(-50%, -50%)`;
      }
      window.requestAnimationFrame(animateCursor);
    };
    animateCursor();

    document.addEventListener('mouseleave', () => {
      cursor.style.opacity = '0';
    });
    document.addEventListener('mouseenter', () => {
      if (initialized) cursor.style.opacity = '1';
    });

    document.addEventListener('mouseover', (e) => {
      if (e.target.closest('a, button, input, select, textarea, [role="button"], .map-hotspot')) {
        cursor.classList.add('hovering');
      }
    });
    document.addEventListener('mouseout', (e) => {
      if (e.target.closest('a, button, input, select, textarea, [role="button"], .map-hotspot')) {
        cursor.classList.remove('hovering');
      }
    });
  }

  /* ==========================================================================
     4. Interactive 3D Monochrome Particle Sphere (Theme-Matched, Desktop Only)
     ========================================================================== */
  const sphereCanvas = document.getElementById('particleSphereCanvas');
  const monolith = document.querySelector('.hero-3d-monolith');

  if (sphereCanvas) {
    const ctx = sphereCanvas.getContext('2d');
    let width = 420;
    let height = 420;
    const isMobileHidden = () => window.innerWidth <= 768;

    const resizeCanvas = () => {
      if (isMobileHidden()) return;
      const rect = sphereCanvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = rect.width;
      height = rect.height;
      sphereCanvas.width = Math.round(width * dpr);
      sphereCanvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    // Batched Volumetric 3D Particle Sphere (Minimizes canvas draw calls so boot + snow stay smooth)
    const PARTICLE_COUNT = 680;
    const TWO_PI = Math.PI * 2;
    const particles = [];
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const u = Math.random() * 2 - 1;
      const theta = Math.random() * TWO_PI;
      const sqrtOneMinusU2 = Math.sqrt(Math.max(0, 1 - u * u));
      const radial =
        i % 3 === 0
          ? 0.22 + Math.cbrt(Math.random()) * 0.78
          : 0.68 + Math.random() * 0.32;

      particles.push({
        hx: sqrtOneMinusU2 * Math.cos(theta) * radial,
        hy: u * radial,
        hz: sqrtOneMinusU2 * Math.sin(theta) * radial,
        size: 0.9 + Math.random() * 1.1,
        alphaSeed: 0.42 + Math.random() * 0.58,
        warm: i % 4 === 0,
        ox: 0,
        oy: 0
      });
    }

    let rotY = 0;
    let rotX = 0.22;
    let pointerX = 0;
    let pointerY = 0;
    let prevPointerX = 0;
    let prevPointerY = 0;
    let pointerVelX = 0;
    let pointerVelY = 0;
    let pointerInSphere = false;
    let tiltTargetX = 0.22;
    let tiltTargetY = 0;

    const renderParticleSphere = () => {
      if (isMobileHidden()) return;
      ctx.clearRect(0, 0, width, height);
      const cx = width * 0.5;
      const cy = height * 0.5;
      const sphereR = Math.min(width, height) * 0.43;

      const cosY = Math.cos(rotY);
      const sinY = Math.sin(rotY);
      const cosX = Math.cos(rotX);
      const sinX = Math.sin(rotX);

      pointerVelX *= 0.86;
      pointerVelY *= 0.86;

      // Group dots into 4 batched canvas paths (depth-back, depth-front, warm-silver, cursor-boosted)
      const bucketBack = [];
      const bucketFront = [];
      const bucketWarm = [];
      const bucketBoost = [];
      const influenceR = sphereR * 0.72;

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];

        const x1 = p.hx * cosY - p.hz * sinY;
        const z1 = p.hx * sinY + p.hz * cosY;
        const y2 = p.hy * cosX - z1 * sinX;
        const z2 = p.hy * sinX + z1 * cosX;

        const baseX = cx + x1 * sphereR;
        const baseY = cy + y2 * sphereR;

        let targetOx = 0;
        let targetOy = 0;
        let boost = 0;

        if (pointerInSphere) {
          const dx = pointerX - (baseX + p.ox * 0.35);
          const dy = pointerY - (baseY + p.oy * 0.35);
          const dist = Math.hypot(dx, dy);

          if (dist < influenceR) {
            const norm = 1 - dist / influenceR;
            const depthWeight = 0.55 + (z2 + 1) * 0.35;
            const pull = Math.pow(norm, 1.25) * 0.52 * depthWeight;
            targetOx = dx * pull + pointerVelX * norm * 0.42;
            targetOy = dy * pull + pointerVelY * norm * 0.42;
            boost = norm;
          }
        }

        const ease = pointerInSphere ? 0.14 : 0.08;
        p.ox += (targetOx - p.ox) * ease;
        p.oy += (targetOy - p.oy) * ease;

        const screenX = baseX + p.ox;
        const screenY = baseY + p.oy;
        const depthFactor = (z2 + 1.15) / 2.15;
        const radius = p.size * (0.72 + depthFactor * 0.55) + boost * 0.75;

        if (boost > 0.25) {
          bucketBoost.push(screenX, screenY, radius);
        } else if (z2 < -0.1) {
          bucketBack.push(screenX, screenY, radius * 0.9);
        } else if (p.warm) {
          bucketWarm.push(screenX, screenY, radius);
        } else {
          bucketFront.push(screenX, screenY, radius);
        }
      }

      const drawPathBucket = (coords, fillStyle) => {
        if (!coords.length) return;
        ctx.fillStyle = fillStyle;
        ctx.beginPath();
        for (let i = 0; i < coords.length; i += 3) {
          const x = coords[i];
          const y = coords[i + 1];
          const r = coords[i + 2];
          ctx.moveTo(x + r, y);
          ctx.arc(x, y, r, 0, TWO_PI);
        }
        ctx.fill();
      };

      drawPathBucket(bucketBack, 'rgba(210, 210, 218, 0.34)');
      drawPathBucket(bucketWarm, 'rgba(212, 200, 184, 0.68)');
      drawPathBucket(bucketFront, 'rgba(238, 238, 244, 0.8)');
      if (bucketBoost.length) {
        drawPathBucket(bucketBoost, 'rgba(255, 255, 255, 0.95)');
      }
    };

    resizeCanvas();
    window.addEventListener('resize', () => {
      resizeCanvas();
      renderParticleSphere();
    });

    if (monolith && !prefersReducedMotion && !isTouchDevice) {
      monolith.addEventListener('mousemove', (e) => {
        if (isMobileHidden()) return;
        const rect = sphereCanvas.getBoundingClientRect();
        const cx = rect.width * 0.5;
        const cy = rect.height * 0.5;
        const sphereR = Math.min(rect.width, rect.height) * 0.45;
        const lx = e.clientX - rect.left;
        const ly = e.clientY - rect.top;

        pointerVelX = Math.max(-24, Math.min(24, lx - prevPointerX));
        pointerVelY = Math.max(-24, Math.min(24, ly - prevPointerY));
        prevPointerX = lx;
        prevPointerY = ly;
        pointerX = lx;
        pointerY = ly;

        const distFromCenter = Math.hypot(lx - cx, ly - cy);
        pointerInSphere = distFromCenter <= sphereR * 1.15;

        const nx = (lx / rect.width) * 2 - 1;
        const ny = (ly / rect.height) * 2 - 1;
        tiltTargetX = 0.22 + ny * 0.35;
        tiltTargetY = nx * 0.45;
      });

      monolith.addEventListener('mouseleave', () => {
        pointerInSphere = false;
        pointerVelX = 0;
        pointerVelY = 0;
        tiltTargetX = 0.22;
        tiltTargetY = 0;
      });
    }

    if (prefersReducedMotion) {
      renderParticleSphere();
    } else {
      const loopSphere = () => {
        if (!isMobileHidden()) {
          rotY += 0.0028 + tiltTargetY * 0.0025;
          rotX += (tiltTargetX - rotX) * 0.04;
          renderParticleSphere();
        }
        window.requestAnimationFrame(loopSphere);
      };
      loopSphere();
    }
  }

  if (!prefersReducedMotion && !isTouchDevice) {
    const heroContent = document.querySelector('.hero-content');
    if (heroContent) {
      heroContent.addEventListener('mousemove', (e) => {
        const rect = heroContent.getBoundingClientRect();
        const nx = (e.clientX - (rect.left + rect.width / 2)) / (rect.width / 2);
        const ny = (e.clientY - (rect.top + rect.height / 2)) / (rect.height / 2);
        heroContent.style.transform = `perspective(1200px) rotateX(${(-ny * 4).toFixed(2)}deg) rotateY(${(nx * 4).toFixed(2)}deg)`;
      });
      heroContent.addEventListener('mouseleave', () => {
        heroContent.style.transform = 'perspective(1200px) rotateX(0deg) rotateY(0deg)';
      });
    }

    if (monolith) {
      monolith.addEventListener('mousemove', (e) => {
        const rect = monolith.getBoundingClientRect();
        const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1;
        monolith.style.transform = `rotateY(${(nx * 7 - 3).toFixed(2)}deg) rotateX(${(-ny * 7 + 2).toFixed(2)}deg)`;
      });
      monolith.addEventListener('mouseleave', () => {
        monolith.style.transform = 'rotateY(-8deg) rotateX(4deg)';
      });
    }
  }

  /* ==========================================================================
     5. Opportunity Cost & Growth Gap Calculator + Polished Bill Burst
     ========================================================================== */
  const tabOpportunity = document.getElementById('tabOpportunity');
  const tabGrowth = document.getElementById('tabGrowth');
  const contentOpportunity = document.getElementById('contentOpportunity');
  const contentGrowth = document.getElementById('contentGrowth');

  const hourlyRateInput = document.getElementById('hourlyRate');
  const hoursWastedInput = document.getElementById('hoursWasted');
  const currentOutputInput = document.getElementById('currentOutput');
  const assetValueInput = document.getElementById('assetValue');

  const hourlyRateVal = document.getElementById('hourlyRateVal');
  const hoursWastedVal = document.getElementById('hoursWastedVal');
  const currentOutputVal = document.getElementById('currentOutputVal');
  const assetValueVal = document.getElementById('assetValueVal');

  const weeklyLossElement = document.getElementById('weeklyLoss');
  const annualLossElement = document.getElementById('annualLoss');
  const additionalAssetsElement = document.getElementById('additionalAssets');
  const growthAddedElement = document.getElementById('growthAdded');
  const calcCtaText = document.getElementById('calcCtaText');

  const calcState = {
    weeklyLoss: 0,
    annualLoss: 0,
    additionalAssets: 0,
    growthAdded: 0
  };

  const formatCurrencyLabel = (amount) =>
    new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      maximumFractionDigits: 0
    }).format(amount);

  const animateOdometer = (element, start, end, duration, prefix = '', suffix = '') => {
    if (!element) return;
    if (element._odometerFrame) {
      window.cancelAnimationFrame(element._odometerFrame);
    }
    if (element._odometerTimer) {
      window.clearTimeout(element._odometerTimer);
    }

    const renderedDigits = parseInt(String(element.textContent || '').replace(/[^\d-]/g, ''), 10);
    const actualStart = Number.isFinite(renderedDigits) ? renderedDigits : start;
    const finalText = `${prefix}${new Intl.NumberFormat('en-US').format(end)}${suffix}`;

    if (prefersReducedMotion || actualStart === end) {
      element.textContent = finalText;
      return;
    }

    let startTimestamp = null;
    const step = (timestamp) => {
      if (!startTimestamp) startTimestamp = timestamp;
      const progress = Math.min((timestamp - startTimestamp) / duration, 1);
      const easedProgress = progress * (2 - progress);
      const current = Math.floor(easedProgress * (end - actualStart) + actualStart);

      element.textContent = `${prefix}${new Intl.NumberFormat('en-US').format(current)}${suffix}`;

      if (progress < 1) {
        element._odometerFrame = window.requestAnimationFrame(step);
      } else {
        element.textContent = finalText;
        element._odometerFrame = null;
      }
    };
    element._odometerFrame = window.requestAnimationFrame(step);
    element._odometerTimer = window.setTimeout(() => {
      if (element._odometerFrame) {
        window.cancelAnimationFrame(element._odometerFrame);
        element._odometerFrame = null;
      }
      element.textContent = finalText;
    }, duration + 60);
  };

  const updateCalculators = () => {
    if (!hourlyRateInput || !hoursWastedInput || !currentOutputInput || !assetValueInput) return;

    const rate = parseInt(hourlyRateInput.value, 10);
    const hours = parseInt(hoursWastedInput.value, 10);
    const output = parseInt(currentOutputInput.value, 10);
    const value = parseInt(assetValueInput.value, 10);

    hourlyRateVal.textContent = `$${rate}/hr`;
    hoursWastedVal.textContent = `${hours} hrs`;
    currentOutputVal.textContent = `${output} assets/mo`;
    assetValueVal.textContent = formatCurrencyLabel(value);

    const targetWeeklyLoss = rate * hours;
    const targetAnnualLoss = targetWeeklyLoss * 52;
    const targetAdditionalAssets = output * 12;
    const targetGrowthAdded = targetAdditionalAssets * value;

    animateOdometer(weeklyLossElement, calcState.weeklyLoss, targetWeeklyLoss, 300, '$');
    animateOdometer(annualLossElement, calcState.annualLoss, targetAnnualLoss, 300, '$');
    animateOdometer(additionalAssetsElement, calcState.additionalAssets, targetAdditionalAssets, 300, '', '');
    animateOdometer(growthAddedElement, calcState.growthAdded, targetGrowthAdded, 300, '$');

    calcState.weeklyLoss = targetWeeklyLoss;
    calcState.annualLoss = targetAnnualLoss;
    calcState.additionalAssets = targetAdditionalAssets;
    calcState.growthAdded = targetGrowthAdded;

    if (calcCtaText && tabOpportunity) {
      if (tabOpportunity.classList.contains('active')) {
        calcCtaText.textContent = 'Automating and streamlining these workflows helps reclaim hours spent on manual admin.';
      } else {
        calcCtaText.textContent = `Reclaiming ${hours} hrs/week creates room beyond ${formatCurrencyLabel(targetAnnualLoss)}/yr in estimated admin drag.`;
      }
    }
  };

  if (tabOpportunity && tabGrowth && contentOpportunity && contentGrowth) {
    tabOpportunity.addEventListener('click', () => {
      tabOpportunity.classList.add('active');
      tabOpportunity.setAttribute('aria-selected', 'true');
      tabGrowth.classList.remove('active');
      tabGrowth.setAttribute('aria-selected', 'false');
      contentOpportunity.classList.add('active');
      contentGrowth.classList.remove('active');
      updateCalculators();
    });

    tabGrowth.addEventListener('click', () => {
      tabOpportunity.classList.remove('active');
      tabOpportunity.setAttribute('aria-selected', 'false');
      tabGrowth.classList.add('active');
      tabGrowth.setAttribute('aria-selected', 'true');
      contentOpportunity.classList.remove('active');
      contentGrowth.classList.add('active');
      updateCalculators();
    });
  }

  [hourlyRateInput, hoursWastedInput, currentOutputInput, assetValueInput].forEach((input) => {
    input?.addEventListener('input', updateCalculators);
  });
  updateCalculators();

  const btnUnlockRevenue = document.getElementById('btnUnlockRevenue');
  const createFloatingBill = (x, y) => {
    if (prefersReducedMotion) return;
    const bill = document.createElement('div');
    bill.className = 'floating-bill';
    bill.setAttribute('aria-hidden', 'true');
    bill.style.left = `${x}px`;
    bill.style.top = `${y}px`;
    bill.style.setProperty('--drift-x-start', `${(Math.random() * 64 - 32).toFixed(1)}px`);
    bill.style.setProperty('--drift-x-end', `${(Math.random() * 200 - 100).toFixed(1)}px`);
    bill.style.setProperty('--drift-y-start', `${(-Math.random() * 26 - 12).toFixed(1)}px`);
    bill.style.setProperty('--drift-y-end', `${(-Math.random() * 140 - 140).toFixed(1)}px`);
    bill.style.setProperty('--rot-start', `${(Math.random() * 44 - 22).toFixed(1)}deg`);
    bill.style.setProperty('--rot-end', `${(Math.random() * 260 - 130).toFixed(1)}deg`);

    const removeBill = () => {
      if (bill.parentNode) bill.remove();
    };
    bill.addEventListener('animationend', removeBill, { once: true });
    document.body.appendChild(bill);
    window.setTimeout(removeBill, 2200);
  };

  if (btnUnlockRevenue) {
    btnUnlockRevenue.addEventListener('click', (e) => {
      const rect = btnUnlockRevenue.getBoundingClientRect();
      const hasPointerCoords = typeof e.clientX === 'number' && e.clientX > 0;
      const originX = hasPointerCoords ? e.clientX : rect.left + rect.width / 2;
      const originY = hasPointerCoords ? e.clientY : rect.top + rect.height / 2;

      for (let i = 0; i < 10; i++) {
        window.setTimeout(() => createFloatingBill(originX, originY), i * 45);
      }
    });
  }

  /* ==========================================================================
     6. Apple-Style Scrollytelling ("How We Work" — Desktop & Mobile)
     ========================================================================== */
  const scrollySection = document.getElementById('how-we-work');
  if (scrollySection) {
    const stageBtns = Array.from(scrollySection.querySelectorAll('.stage-nav-btn'));
    const stagePanels = Array.from(scrollySection.querySelectorAll('.stage-panel'));
    const railProgress = scrollySection.querySelector('.stage-rail-progress');
    let currentStage = 0;

    const setActiveStage = (index) => {
      const clamped = Math.max(0, Math.min(stagePanels.length - 1, index));
      currentStage = clamped;

      stageBtns.forEach((btn, idx) => {
        const active = idx === clamped;
        btn.classList.toggle('is-active', active);
        btn.setAttribute('aria-selected', String(active));
      });

      stagePanels.forEach((panel, idx) => {
        panel.classList.toggle('is-active', idx === clamped);
        panel.classList.toggle('is-past', idx < clamped);
      });

      if (railProgress) {
        railProgress.style.transform = `translateY(${clamped * 100}%)`;
      }
    };

    stageBtns.forEach((btn, idx) => {
      btn.addEventListener('click', () => {
        if (prefersReducedMotion) {
          setActiveStage(idx);
          stagePanels[idx]?.scrollIntoView({ behavior: 'auto', block: 'nearest' });
          return;
        }
        const scrollable = Math.max(1, scrollySection.offsetHeight - window.innerHeight);
        const scrollyTop = scrollySection.getBoundingClientRect().top + window.scrollY;
        const targetOffset = scrollyTop + scrollable * ((idx + 0.15) / stagePanels.length);
        window.scrollTo({ top: targetOffset, behavior: 'smooth' });
      });
    });

    const onScrollyScroll = () => {
      if (window.innerWidth <= 768 || prefersReducedMotion) return;
      const rect = scrollySection.getBoundingClientRect();
      const scrollable = Math.max(1, scrollySection.offsetHeight - window.innerHeight);
      const progress = Math.min(0.9999, Math.max(0, -rect.top / scrollable));
      const idx = Math.min(stagePanels.length - 1, Math.floor(progress * stagePanels.length));
      if (idx !== currentStage) {
        setActiveStage(idx);
      }
    };

    // Mobile centered glass progressive unfold (1 -> 2 -> 3 -> 4)
    const mobSteps = Array.from(scrollySection.querySelectorAll('.mobile-unfold-step'));
    let mobUnfoldTimer = null;

    const unfoldUpTo = (highestIdx) => {
      mobSteps.forEach((step, idx) => {
        if (idx <= highestIdx) {
          step.classList.add('is-unfolded');
        }
      });
    };

    if (mobSteps.length) {
      if (prefersReducedMotion) {
        unfoldUpTo(mobSteps.length - 1);
      } else {
        const updateMobileGlassUnfold = () => {
          if (window.innerWidth > 768) return;
          const shell = document.getElementById('mobileGlassShell');
          if (!shell) return;
          const shellRect = shell.getBoundingClientRect();
          const vh = window.innerHeight;

          // Unfold 1, then 2, then 3, then 4 cleanly as the glass container enters/moves through view
          mobSteps.forEach((step, idx) => {
            const r = step.getBoundingClientRect();
            if (r.top <= vh * 0.88) {
              step.classList.add('is-unfolded');
            }
          });

          // If section is visible and steps remain folded, sequentially unfold remaining steps smoothly
          if (shellRect.top < vh * 0.82 && shellRect.bottom > 68 && !mobUnfoldTimer) {
            let nextIdx = mobSteps.findIndex((s) => !s.classList.contains('is-unfolded'));
            if (nextIdx !== -1) {
              mobUnfoldTimer = window.setInterval(() => {
                if (nextIdx >= mobSteps.length) {
                  window.clearInterval(mobUnfoldTimer);
                  mobUnfoldTimer = null;
                  return;
                }
                mobSteps[nextIdx].classList.add('is-unfolded');
                nextIdx++;
              }, 260);
            }
          }
        };

        window.addEventListener('scroll', updateMobileGlassUnfold, { passive: true });
        mobSteps.forEach((step, idx) => {
          step.addEventListener('click', () => unfoldUpTo(idx));
        });
        updateMobileGlassUnfold();
      }
    }

    window.addEventListener('scroll', onScrollyScroll, { passive: true });
    onScrollyScroll();

    setActiveStage(0);
  }

  /* ==========================================================================
     7. Compact Workflow Matrix (#matrix)
     ========================================================================== */
  const matrixTasks = document.querySelectorAll('.matrix-task-btn');
  const feedbackPlaceholder = document.getElementById('feedbackPlaceholder');
  const feedbackContent = document.getElementById('feedbackContent');
  const feedbackTaskTitle = document.getElementById('feedbackTaskTitle');
  const feedbackText = document.getElementById('feedbackText');

  const matrixFeedbacks = {
    'core-vision': 'High Impact · Keep In-House: Strategic direction stays with you while dashboards and reporting handle the data behind it.',
    'core-relationships': 'High Impact · Keep In-House: Key client relationships stay personal with automated CRM reminders supporting follow-ups.',
    'core-decisions': 'High Impact · Keep In-House: Commercial decisions stay yours, backed by clean digital tools instead of manual spreadsheets.',
    'ai-triage': 'High Impact · AI-Assisted: AI categorises, drafts and routes incoming client enquiries into the right workflow automatically.',
    'ai-summaries': 'High Impact · AI-Assisted: Convert call notes and documents into structured action items inside your workspace.',
    'ai-knowledge': 'High Impact · AI-Assisted: Instant answers from internal docs and SOPs without hunting through folders.',
    'auto-crm': 'Repetitive · Automate First: Connect forms, inboxes and your CRM so leads and client statuses sync automatically.',
    'auto-followup': 'Repetitive · Automate First: Automated sequences keep proposals, onboarding steps and check-ins on track.',
    'auto-reporting': 'Repetitive · Automate First: Sync live metrics across tools instead of spending hours updating spreadsheets.',
    'friction-copy': 'Manual Overhead · Eliminate: Replace repetitive data entry between apps with direct automated triggers.',
    'friction-handoffs': 'Manual Overhead · Eliminate: Standardise internal handoffs so work moves smoothly from enquiry to delivery.',
    'friction-status': 'Manual Overhead · Eliminate: Clear workflow visibility eliminates constant status-checking interruptions.'
  };

  if (matrixTasks.length && feedbackPlaceholder && feedbackContent && feedbackTaskTitle && feedbackText) {
    matrixTasks.forEach((btn) => {
      btn.addEventListener('click', () => {
        matrixTasks.forEach((t) => t.classList.remove('selected'));
        btn.classList.add('selected');

        const key = btn.getAttribute('data-tooltip');
        const title = btn.getAttribute('data-title');
        feedbackPlaceholder.style.display = 'none';
        feedbackContent.style.display = 'block';
        feedbackTaskTitle.textContent = title || '';
        feedbackText.textContent = matrixFeedbacks[key] || 'Workflow analysis selected.';
      });
    });
  }

  /* ==========================================================================
     8. Global Operations Timezone Map (Circular Dots + Tooltip)
     ========================================================================== */
  const hotspots = document.querySelectorAll('.map-hotspot');
  const tooltip = document.getElementById('timezoneTooltip');
  const tooltipCity = document.getElementById('tooltipCity');
  const tooltipTime = document.getElementById('tooltipTime');

  if (hotspots.length && tooltip && tooltipCity && tooltipTime) {
    const timezoneMap = {
      CALIFORNIA: 'America/Los_Angeles',
      LONDON: 'Europe/London',
      DUBAI: 'Asia/Dubai',
      TOKYO: 'Asia/Tokyo'
    };

    let activeHotspot = null;

    const getCityTime = (tz) => {
      try {
        return new Date().toLocaleTimeString('en-US', {
          timeZone: tz,
          hour: '2-digit',
          minute: '2-digit',
          hour12: true
        });
      } catch {
        return '--:--';
      }
    };

    const updateTooltip = (spot) => {
      activeHotspot = spot;
      const city = spot.getAttribute('data-city');
      tooltipCity.textContent = city;
      tooltipTime.textContent = getCityTime(timezoneMap[city]);
      tooltip.classList.add('active');

      const rect = spot.getBoundingClientRect();
      const parent = spot.offsetParent;
      if (parent) {
        const parentRect = parent.getBoundingClientRect();
        const pad = 8;
        const ttW = tooltip.offsetWidth || 120;
        const ttH = tooltip.offsetHeight || 52;
        const spotCX = rect.left - parentRect.left + rect.width / 2;
        const spotTop = rect.top - parentRect.top;
        const spotBottom = spotTop + rect.height;

        const maxLeft = Math.max(pad, parentRect.width - ttW - pad);
        const clampedLeft = Math.max(pad, Math.min(maxLeft, spotCX - ttW / 2));

        // Place above dot if there is clean headroom inside the map box, otherwise flip cleanly below
        const preferredTop = spotTop - ttH - 10;
        const fallbackBelow = spotBottom + 10;
        const rawTop = preferredTop >= pad ? preferredTop : fallbackBelow;
        const maxTop = Math.max(pad, parentRect.height - ttH - pad);
        const clampedTop = Math.max(pad, Math.min(maxTop, rawTop));

        tooltip.style.left = `${clampedLeft}px`;
        tooltip.style.top = `${clampedTop}px`;
      }
    };

    hotspots.forEach((spot) => {
      spot.addEventListener('mouseenter', () => updateTooltip(spot));
      spot.addEventListener('click', () => updateTooltip(spot));
      spot.addEventListener('focus', () => updateTooltip(spot));
      spot.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          updateTooltip(spot);
        }
      });
      spot.addEventListener('mouseleave', () => {
        activeHotspot = null;
        tooltip.classList.remove('active');
      });
      spot.addEventListener('blur', () => {
        activeHotspot = null;
        tooltip.classList.remove('active');
      });
    });

    window.setInterval(() => {
      if (activeHotspot) updateTooltip(activeHotspot);
    }, 10000);
  }

  /* ==========================================================================
     9. Unified Spotlight Cards & Scroll-Triggered Reveals
     ========================================================================== */
  const spotlightCards = document.querySelectorAll('.service-card, .matrix-quadrant');
  spotlightCards.forEach((card) => {
    card.addEventListener('mousemove', (e) => {
      const rect = card.getBoundingClientRect();
      card.style.setProperty('--x', `${e.clientX - rect.left}px`);
      card.style.setProperty('--y', `${e.clientY - rect.top}px`);
    });
    card.addEventListener('touchstart', () => card.classList.add('active'), { passive: true });
    card.addEventListener('touchend', () => window.setTimeout(() => card.classList.remove('active'), 160));
    card.addEventListener('touchcancel', () => card.classList.remove('active'));
  });

  const revealTargets = document.querySelectorAll('.reveal-up');
  if (!prefersReducedMotion && 'IntersectionObserver' in window && revealTargets.length) {
    const revealObs = new IntersectionObserver(
      (entries, obs) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            obs.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.1, rootMargin: '0px 0px -30px 0px' }
    );
    revealTargets.forEach((el) => revealObs.observe(el));
  } else {
    revealTargets.forEach((el) => el.classList.add('is-visible'));
  }

  /* ==========================================================================
     10. Contact Form Validation, Loading, Success & Error States (Formspree)
     ========================================================================== */
  const FORMSPREE_ENDPOINT = 'https://formspree.io/f/xgayzpvq';
  const contactForm = document.getElementById('contactForm');
  const formSuccess = document.getElementById('formSuccess');
  const formErrorBanner = document.getElementById('formErrorBanner');

  if (contactForm && formSuccess) {
    const submitBtn = document.getElementById('submitBtn');
    const submitLabel = submitBtn?.querySelector('.btn-label');
    const defaultBtnLabel = submitLabel ? submitLabel.textContent.trim() : 'Start a Conversation';
    const defaultErrorHtml = formErrorBanner ? formErrorBanner.innerHTML : '';
    let isSubmitting = false;

    const showFieldError = (id, msg) => {
      const el = document.getElementById(id);
      const err = el?.closest('.form-group')?.querySelector('.field-error-msg');
      if (err) err.textContent = msg;
      if (el) {
        if (msg) el.setAttribute('aria-invalid', 'true');
        else el.removeAttribute('aria-invalid');
      }
    };

    const showFormError = (apiMessage) => {
      if (!formErrorBanner) return;
      if (apiMessage) {
        formErrorBanner.textContent = apiMessage;
      } else {
        formErrorBanner.innerHTML = defaultErrorHtml;
      }
      formErrorBanner.hidden = false;
    };

    ['clientName', 'clientEmail', 'clientBottleneck', 'clientMsg'].forEach((id) => {
      const el = document.getElementById(id);
      el?.addEventListener('input', () => {
        showFieldError(id, '');
        if (formErrorBanner) formErrorBanner.hidden = true;
      });
      el?.addEventListener('change', () => {
        showFieldError(id, '');
        if (formErrorBanner) formErrorBanner.hidden = true;
      });
    });

    contactForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (isSubmitting) return;
      if (formErrorBanner) formErrorBanner.hidden = true;

      const gotchaEl = contactForm.querySelector('input[name="_gotcha"]');
      if (gotchaEl && gotchaEl.value.trim() !== '') {
        return;
      }

      const nameEl = document.getElementById('clientName');
      const emailEl = document.getElementById('clientEmail');
      const roleEl = document.getElementById('clientRole');
      const topicEl = document.getElementById('clientBottleneck');
      const msgEl = document.getElementById('clientMsg');
      const subjectEl = document.getElementById('clientSubject');
      const emailSubjectEl = document.getElementById('clientEmailSubject');

      const nameVal = nameEl.value.trim();
      const emailVal = emailEl.value.trim();
      const roleVal = roleEl ? roleEl.value.trim() : '';
      const topicVal = topicEl.value;
      const msgVal = msgEl.value.trim();

      let ok = true;
      if (!nameVal) {
        showFieldError('clientName', 'Please enter your name.');
        ok = false;
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailVal)) {
        showFieldError('clientEmail', 'Please enter a valid email address.');
        ok = false;
      }
      if (!topicVal) {
        showFieldError('clientBottleneck', 'Please select a focus area.');
        ok = false;
      }
      if (msgVal.length < 10) {
        showFieldError('clientMsg', 'Please include a few words about your project or workflow.');
        ok = false;
      }

      if (!ok) {
        contactForm.querySelector('[aria-invalid="true"]')?.focus();
        return;
      }

      const topicLabel = topicEl.options[topicEl.selectedIndex]?.text || topicVal;
      const computedSubject = `JORDAN WORLD Enquiry: ${topicLabel} — ${nameVal}`;
      if (subjectEl) subjectEl.value = computedSubject;
      if (emailSubjectEl) emailSubjectEl.value = computedSubject;

      const formData = new FormData(contactForm);
      formData.set('name', nameVal);
      formData.set('email', emailVal);
      formData.set('role', roleVal || 'Not specified');
      formData.set('bottleneck', topicVal);
      formData.set('subject', computedSubject);
      formData.set('_subject', computedSubject);
      formData.set('_replyto', emailVal);
      formData.set('message', msgVal);

      isSubmitting = true;
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.setAttribute('aria-busy', 'true');
        submitBtn.classList.add('is-loading');
      }
      if (submitLabel) submitLabel.textContent = 'Sending...';

      try {
        const endpoint = contactForm.getAttribute('action') || FORMSPREE_ENDPOINT;
        const res = await fetch(endpoint, {
          method: 'POST',
          body: formData,
          headers: { Accept: 'application/json' }
        });

        let data = null;
        try {
          data = await res.json();
        } catch {
          data = null;
        }

        if (res.ok && (!data || data.ok !== false)) {
          contactForm.reset();
          ['clientName', 'clientEmail', 'clientBottleneck', 'clientMsg'].forEach((id) => showFieldError(id, ''));
          contactForm.style.display = 'none';
          formSuccess.hidden = false;
          formSuccess.classList.add('show');
          formSuccess.style.opacity = '1';
          formSuccess.style.visibility = 'visible';
          formSuccess.style.position = 'relative';
          formSuccess.style.top = 'auto';
          formSuccess.style.left = 'auto';
          formSuccess.style.transform = 'none';
        } else {
          const apiErr = Array.isArray(data?.errors) && data.errors.length
            ? data.errors.map((err) => err.message).join(' ')
            : '';
          showFormError(apiErr);
        }
      } catch {
        showFormError('');
      } finally {
        isSubmitting = false;
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.removeAttribute('aria-busy');
          submitBtn.classList.remove('is-loading');
        }
        if (submitLabel) submitLabel.textContent = defaultBtnLabel;
      }
    });
  }

  /* ==========================================================================
     10. Crisp Christmas Snowflakes (Fewer Count, Bright Clean Crystal Shapes)
     ========================================================================== */
  const snowCanvas = document.getElementById('snowfallCanvas');
  if (snowCanvas && !prefersReducedMotion) {
    const sCtx = snowCanvas.getContext('2d');
    if (sCtx) {
      let vw = 0;
      let vh = 0;
      let dpr = 1;
      let flakes = [];
      let snowRafId = null;
      let lastFrameTime = performance.now();

      // Pre-render 3 crisp high-DPI 6-point hexagonal crystal sprites (no blurry/shabby hairlines)
      const SPRITE_SIZE = 64;
      const createCrystalSprite = (variant) => {
        const off = document.createElement('canvas');
        off.width = SPRITE_SIZE;
        off.height = SPRITE_SIZE;
        const octx = off.getContext('2d');
        const c = SPRITE_SIZE * 0.5;
        const arm = 21;

        octx.translate(c, c);
        octx.strokeStyle = '#ffffff';
        octx.fillStyle = '#ffffff';
        octx.lineCap = 'round';
        octx.lineJoin = 'round';

        for (let k = 0; k < 6; k++) {
          octx.save();
          octx.rotate((k * Math.PI) / 3);

          // Main crystal spoke
          octx.lineWidth = 2.1;
          octx.beginPath();
          octx.moveTo(0, 0);
          octx.lineTo(0, -arm);
          octx.stroke();

          // Outer chevron branch
          octx.lineWidth = 1.65;
          octx.beginPath();
          octx.moveTo(-4.8, -11.5);
          octx.lineTo(0, -15.5);
          octx.lineTo(4.8, -11.5);
          octx.stroke();

          if (variant !== 2) {
            // Inner chevron branch
            octx.lineWidth = 1.45;
            octx.beginPath();
            octx.moveTo(-3.4, -6.2);
            octx.lineTo(0, -9.2);
            octx.lineTo(3.4, -6.2);
            octx.stroke();
          }

          if (variant === 0) {
            // Crisp hexagonal tip diamond
            octx.beginPath();
            octx.arc(0, -arm, 1.4, 0, Math.PI * 2);
            octx.fill();
          }
          octx.restore();
        }

        // Clean miniature inner hex ring
        octx.lineWidth = 1.4;
        octx.beginPath();
        for (let k = 0; k < 6; k++) {
          const ang = (k * Math.PI) / 3;
          const px = Math.cos(ang) * 4.5;
          const py = Math.sin(ang) * 4.5;
          if (k === 0) octx.moveTo(px, py);
          else octx.lineTo(px, py);
        }
        octx.closePath();
        octx.stroke();

        return off;
      };

      const crystalSprites = [createCrystalSprite(0), createCrystalSprite(1), createCrystalSprite(2)];

      const getFlakeCount = (width) => {
        if (width <= 640) return 10;
        if (width <= 1024) return 15;
        return 22;
      };

      const createFlake = (scatterY = false) => {
        const near = Math.random() > 0.45;
        return {
          x: Math.random() * vw,
          y: scatterY ? Math.random() * vh : -24 - Math.random() * vh * 0.15,
          size: near ? 12 + Math.random() * 5.5 : 8.5 + Math.random() * 3.5,
          speedY: near ? 34 + Math.random() * 16 : 22 + Math.random() * 12,
          swayAmp: near ? 12 + Math.random() * 8 : 7 + Math.random() * 6,
          swayFreq: 0.45 + Math.random() * 0.5,
          phase: Math.random() * Math.PI * 2,
          rot: Math.random() * Math.PI * 2,
          rotSpeed: (Math.random() > 0.5 ? 1 : -1) * (0.28 + Math.random() * 0.45),
          alpha: near ? 0.78 + Math.random() * 0.18 : 0.58 + Math.random() * 0.2,
          sprite: crystalSprites[Math.floor(Math.random() * crystalSprites.length)]
        };
      };

      const resizeSnowCanvas = () => {
        vw = window.innerWidth;
        vh = window.innerHeight;
        dpr = Math.min(window.devicePixelRatio || 1, 2);
        snowCanvas.width = Math.floor(vw * dpr);
        snowCanvas.height = Math.floor(vh * dpr);
        sCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

        const targetCount = getFlakeCount(vw);
        if (flakes.length === 0) {
          for (let i = 0; i < targetCount; i++) {
            flakes.push(createFlake(true));
          }
        } else if (flakes.length < targetCount) {
          while (flakes.length < targetCount) flakes.push(createFlake(true));
        } else if (flakes.length > targetCount) {
          flakes.length = targetCount;
        }
      };

      const drawSnow = (now) => {
        // Clamp delta tightly on mobile/laptop cold boot so snowflakes never jump or stutter
        const dt = Math.min(0.032, Math.max(0.001, (now - lastFrameTime) / 1000));
        lastFrameTime = now;
        const elapsed = now * 0.001;

        sCtx.clearRect(0, 0, vw, vh);

        for (let i = 0; i < flakes.length; i++) {
          const f = flakes[i];
          f.y += f.speedY * dt;
          f.x += Math.sin(elapsed * f.swayFreq + f.phase) * f.swayAmp * dt;
          f.rot += f.rotSpeed * dt;

          if (f.y - f.size > vh + 12) {
            flakes[i] = createFlake(false);
            continue;
          }
          if (f.x < -24) f.x = vw + 24;
          else if (f.x > vw + 24) f.x = -24;

          sCtx.save();
          sCtx.globalAlpha = f.alpha;
          sCtx.translate(f.x, f.y);
          sCtx.rotate(f.rot);
          const half = f.size * 0.5;
          sCtx.drawImage(f.sprite, -half, -half, f.size, f.size);
          sCtx.restore();
        }
        sCtx.globalAlpha = 1;

        if (!document.hidden) {
          snowRafId = window.requestAnimationFrame(drawSnow);
        } else {
          snowRafId = null;
        }
      };

      resizeSnowCanvas();
      window.addEventListener('resize', resizeSnowCanvas, { passive: true });
      document.addEventListener('visibilitychange', () => {
        if (!document.hidden && !snowRafId) {
          lastFrameTime = performance.now();
          snowRafId = window.requestAnimationFrame(drawSnow);
        }
      });

      startSmoothSnowfall = () => {
        if (snowRafId) return;
        lastFrameTime = performance.now();
        snowRafId = window.requestAnimationFrame(drawSnow);
      };

      // If no splash overlay, start right away
      if (!bootSplash) {
        startSmoothSnowfall();
      }
    }
  }

  // Trigger splash minimize cleanly after initial resources & two compositor frames warm up
  if (bootSplash) {
    const bootMinHold = prefersReducedMotion ? 100 : 520;
    const bootStartedAt = performance.now();
    const scheduleMinimize = () => {
      const elapsed = performance.now() - bootStartedAt;
      const wait = Math.max(0, bootMinHold - elapsed);
      window.setTimeout(() => {
        window.requestAnimationFrame(() => {
          window.requestAnimationFrame(dismissBootSplash);
        });
      }, wait);
    };

    if (document.readyState === 'complete') {
      scheduleMinimize();
    } else {
      window.addEventListener('load', scheduleMinimize, { once: true });
      window.setTimeout(dismissBootSplash, 950);
    }
  }
});
