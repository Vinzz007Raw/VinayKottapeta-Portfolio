/* RiVirtual — zoom-only viewer for the Low Fidelity (#low-fidelity) and
   High Fidelity (#high-fidelity) screen grids. Loaded only on rivirtual.html. */
(function () {
  'use strict';

  const CARD_SELECTOR = '#low-fidelity .wireframe-card, #high-fidelity .wireframe-card';
  const DRAG_THRESHOLD = 6; // px of movement before a press counts as a drag
  const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const coarsePointer = () => window.matchMedia('(hover: none), (pointer: coarse)').matches;

  const cards = [...document.querySelectorAll(CARD_SELECTOR)];
  if (!cards.length) return;

  /* ---------- viewer markup ---------- */
  const viewer = document.createElement('div');
  viewer.className = 'fz-viewer';
  viewer.id = 'fidelity-zoom';
  viewer.setAttribute('role', 'dialog');
  viewer.setAttribute('aria-modal', 'true');
  viewer.setAttribute('aria-labelledby', 'fz-caption');
  viewer.setAttribute('aria-hidden', 'true');
  viewer.innerHTML = [
    '<div class="fz-stage">',
    '  <img class="fz-img" alt="" draggable="false">',
    '</div>',
    '<div class="fz-toolbar">',
    '  <button type="button" class="fz-btn fz-zoom-toggle" aria-pressed="false">Zoom in</button>',
    '  <button type="button" class="fz-btn fz-close" aria-label="Close viewer">&times;</button>',
    '</div>',
    '<p class="fz-caption" id="fz-caption"></p>',
    '<p class="fz-hint" aria-live="polite"></p>'
  ].join('');
  document.body.appendChild(viewer);

  const stage = viewer.querySelector('.fz-stage');
  const img = viewer.querySelector('.fz-img');
  const closeBtn = viewer.querySelector('.fz-close');
  const zoomBtn = viewer.querySelector('.fz-zoom-toggle');
  const captionEl = viewer.querySelector('.fz-caption');
  const hintEl = viewer.querySelector('.fz-hint');

  let isOpen = false;
  let zoomed = false;
  let returnFocus = null;

  // Geometry: the image is laid out at its fitted size; zoom is applied with
  // translate(tx, ty) scale(s), transform-origin 0 0, in stage coordinates.
  let fitW = 0;
  let fitH = 0;
  let fitX = 0;
  let fitY = 0;
  let zoomScale = 1;
  let tx = 0;
  let ty = 0;

  const stageSize = () => ({ w: stage.clientWidth, h: stage.clientHeight });

  function computeFit() {
    const { w, h } = stageSize();
    const nw = img.naturalWidth || 1;
    const nh = img.naturalHeight || 1;
    const k = Math.min(w / nw, h / nh);
    fitW = nw * k;
    fitH = nh * k;
    fitX = (w - fitW) / 2;
    fitY = (h - fitH) / 2;
    img.style.width = fitW + 'px';
    img.style.height = fitH + 'px';
  }

  // Zoom so the screen is shown at roughly its natural pixel size on desktop
  // (never less than 2.5x the fitted size), and about 3x the phone's width on
  // small screens, so labels and fields are readable.
  function computeZoomScale() {
    const { w } = stageSize();
    const nw = img.naturalWidth || fitW;
    const targetW = w < 768
      ? Math.min(nw, Math.max(fitW * 2.5, w * 2.1))
      : Math.max(nw, fitW * 2.5);
    return Math.max(1.5, targetW / fitW);
  }

  function clampPan() {
    const { w, h } = stageSize();
    const sw = fitW * zoomScale;
    const sh = fitH * zoomScale;
    tx = sw <= w ? (w - sw) / 2 : Math.min(0, Math.max(w - sw, tx));
    ty = sh <= h ? (h - sh) / 2 : Math.min(0, Math.max(h - sh, ty));
  }

  function render(animate) {
    img.classList.toggle('fz-animate', !!animate && !reducedMotion());
    if (zoomed) {
      img.style.transform = 'translate(' + tx + 'px,' + ty + 'px) scale(' + zoomScale + ')';
    } else {
      img.style.transform = 'translate(' + fitX + 'px,' + fitY + 'px) scale(1)';
    }
    viewer.classList.toggle('is-zoomed', zoomed);
    zoomBtn.textContent = zoomed ? 'Zoom out' : 'Zoom in';
    zoomBtn.setAttribute('aria-pressed', zoomed ? 'true' : 'false');
    const touch = coarsePointer();
    if (zoomed) {
      hintEl.textContent = touch
        ? 'Drag to move around · Tap Zoom out to go back'
        : 'Drag to move around · Click to zoom out';
    } else {
      hintEl.textContent = touch
        ? 'Tap the screen to zoom into details'
        : 'Click any spot to zoom into details';
    }
  }

  function pointInStage(clientX, clientY) {
    const r = stage.getBoundingClientRect();
    return { x: clientX - r.left, y: clientY - r.top };
  }

  function pointOnImage(p) {
    return p.x >= fitX && p.x <= fitX + fitW && p.y >= fitY && p.y <= fitY + fitH;
  }

  function zoomInAt(p) {
    zoomScale = computeZoomScale();
    // Keep the clicked spot under the pointer/finger.
    const ix = (p.x - fitX) / fitW;
    const iy = (p.y - fitY) / fitH;
    tx = p.x - ix * fitW * zoomScale;
    ty = p.y - iy * fitH * zoomScale;
    zoomed = true;
    clampPan();
    render(true);
  }

  function zoomOut() {
    zoomed = false;
    render(true);
  }

  function open(card) {
    const cardImg = card.querySelector('img');
    if (!cardImg) return;
    const caption = card.querySelector('figcaption');
    returnFocus = card;
    captionEl.textContent = caption ? caption.textContent.trim() : (cardImg.alt || '');
    img.alt = cardImg.alt || '';
    zoomed = false;
    isOpen = true;
    viewer.classList.add('open');
    viewer.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';

    const ready = () => {
      computeFit();
      render(false);
    };
    img.onload = ready;
    img.src = cardImg.currentSrc || cardImg.src;
    if (img.complete && img.naturalWidth) ready();
    window.requestAnimationFrame(() => closeBtn.focus({ preventScroll: true }));
  }

  function close() {
    if (!isOpen) return;
    isOpen = false;
    zoomed = false;
    viewer.classList.remove('open', 'is-zoomed', 'is-dragging');
    viewer.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
    img.removeAttribute('src');
    if (returnFocus && typeof returnFocus.focus === 'function') {
      returnFocus.focus({ preventScroll: true });
    }
    returnFocus = null;
  }

  /* ---------- card clicks (capture phase, so the shared lightbox does not open) ---------- */
  cards.forEach((card) => {
    card.classList.add('fz-card');
    const caption = card.querySelector('figcaption');
    if (caption) card.setAttribute('aria-label', 'Open with zoom: ' + caption.textContent.trim());
    card.addEventListener('click', (e) => {
      e.stopImmediatePropagation();
      open(card);
    }, true);
    card.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        e.stopImmediatePropagation();
        open(card);
      }
    }, true);
  });

  /* ---------- pointer: click vs drag ---------- */
  let press = null;

  stage.addEventListener('pointerdown', (e) => {
    if (e.button !== undefined && e.button !== 0 && e.pointerType === 'mouse') return;
    press = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      tx,
      ty,
      moved: false,
      onImage: e.target === img
    };
    try { stage.setPointerCapture(e.pointerId); } catch (_) { /* ignore */ }
  });

  stage.addEventListener('pointermove', (e) => {
    if (!press || e.pointerId !== press.id) return;
    const dx = e.clientX - press.x;
    const dy = e.clientY - press.y;
    if (!press.moved && Math.hypot(dx, dy) > DRAG_THRESHOLD) {
      press.moved = true;
      if (zoomed) viewer.classList.add('is-dragging');
    }
    if (press.moved && zoomed) {
      tx = press.tx + dx;
      ty = press.ty + dy;
      clampPan();
      render(false);
    }
  });

  function endPress(e, cancelled) {
    if (!press || e.pointerId !== press.id) return;
    const p = press;
    press = null;
    viewer.classList.remove('is-dragging');
    try { stage.releasePointerCapture(e.pointerId); } catch (_) { /* ignore */ }
    if (cancelled || p.moved) return; // a drag only pans; it never toggles zoom

    if (zoomed) {
      zoomOut();
      return;
    }
    const pt = pointInStage(p.x, p.y);
    if (p.onImage || pointOnImage(pt)) {
      zoomInAt(pt);
    } else {
      close(); // click on the empty backdrop around the fitted screen
    }
  }

  stage.addEventListener('pointerup', (e) => endPress(e, false));
  stage.addEventListener('pointercancel', (e) => endPress(e, true));
  stage.addEventListener('dragstart', (e) => e.preventDefault());

  zoomBtn.addEventListener('click', () => {
    if (zoomed) {
      zoomOut();
    } else {
      const { w, h } = stageSize();
      zoomInAt({ x: w / 2, y: h / 2 });
    }
  });
  closeBtn.addEventListener('click', close);

  document.addEventListener('keydown', (e) => {
    if (!isOpen) return;
    if (e.key === 'Escape') {
      e.stopImmediatePropagation();
      close();
    } else if (e.key === 'Tab') {
      // simple focus trap between the two toolbar buttons
      const focusables = [zoomBtn, closeBtn];
      const i = focusables.indexOf(document.activeElement);
      e.preventDefault();
      const next = e.shiftKey ? (i <= 0 ? focusables.length - 1 : i - 1) : (i + 1) % focusables.length;
      focusables[next].focus();
    } else if (zoomed && ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) {
      e.preventDefault();
      const step = 80;
      if (e.key === 'ArrowLeft') tx += step;
      if (e.key === 'ArrowRight') tx -= step;
      if (e.key === 'ArrowUp') ty += step;
      if (e.key === 'ArrowDown') ty -= step;
      clampPan();
      render(false);
    }
  }, true);

  window.addEventListener('resize', () => {
    if (!isOpen) return;
    const prevZoom = zoomed;
    const ratioX = zoomed ? (-tx + stageSize().w / 2) / (fitW * zoomScale) : 0.5;
    const ratioY = zoomed ? (-ty + stageSize().h / 2) / (fitH * zoomScale) : 0.5;
    computeFit();
    if (prevZoom) {
      zoomScale = computeZoomScale();
      const { w, h } = stageSize();
      tx = w / 2 - ratioX * fitW * zoomScale;
      ty = h / 2 - ratioY * fitH * zoomScale;
      clampPan();
    }
    render(false);
  });
})();
