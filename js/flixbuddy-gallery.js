/* FlixBuddy case study — screen gallery with an accessible full-size lightbox */
(function () {
  'use strict';

  var frames = Array.prototype.slice.call(document.querySelectorAll('.fb-screen__frame'));
  var box = document.getElementById('fb-lightbox');
  if (!frames.length || !box) return;

  var img = document.getElementById('fb-lightbox-img');
  var stage = document.getElementById('fb-lightbox-stage');
  var titleEl = document.getElementById('fb-lightbox-title');
  var countEl = document.getElementById('fb-lightbox-count');
  var closeBtn = document.getElementById('fb-lightbox-close');
  var prevBtn = document.getElementById('fb-lightbox-prev');
  var nextBtn = document.getElementById('fb-lightbox-next');

  var current = 0;
  var returnFocus = null;
  var inerted = [];

  function data(i) {
    var el = frames[i].querySelector('img');
    return { full: el.getAttribute('data-full') || el.currentSrc || el.src, alt: el.alt, title: el.getAttribute('data-title') || '' };
  }

  function preload(i) {
    var n = (i + frames.length) % frames.length;
    var p = new Image();
    p.src = data(n).full;
  }

  function show(i) {
    current = (i + frames.length) % frames.length;
    var d = data(current);
    box.classList.add('is-loading');
    img.onload = function () { box.classList.remove('is-loading'); };
    img.src = d.full;
    img.alt = d.alt;
    titleEl.textContent = d.title;
    countEl.textContent = '(' + (current + 1) + ' of ' + frames.length + ')';
    stage.scrollTop = 0;
    preload(current + 1);
    preload(current - 1);
  }

  function setBackgroundInert(on) {
    if (on) {
      inerted = Array.prototype.slice.call(document.body.children).filter(function (el) {
        return el !== box && el.tagName !== 'SCRIPT' && !el.hasAttribute('inert');
      });
      inerted.forEach(function (el) { el.setAttribute('inert', ''); });
    } else {
      inerted.forEach(function (el) { el.removeAttribute('inert'); });
      inerted = [];
    }
  }

  function open(i, trigger) {
    returnFocus = trigger || document.activeElement;
    show(i);
    setBackgroundInert(true);
    box.classList.add('open');
    box.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
    window.requestAnimationFrame(function () { closeBtn.focus(); });
  }

  function close() {
    box.classList.remove('open');
    box.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
    setBackgroundInert(false);
    if (returnFocus && typeof returnFocus.focus === 'function') returnFocus.focus();
    returnFocus = null;
  }

  function isOpen() { return box.classList.contains('open'); }

  frames.forEach(function (btn, i) {
    btn.addEventListener('click', function () { open(i, btn); });
  });

  closeBtn.addEventListener('click', close);
  prevBtn.addEventListener('click', function () { show(current - 1); });
  nextBtn.addEventListener('click', function () { show(current + 1); });
  box.addEventListener('click', function (e) {
    if (e.target === box || e.target.classList.contains('fb-lightbox__main')) close();
  });

  document.addEventListener('keydown', function (e) {
    if (!isOpen()) return;
    if (e.key === 'Escape') { e.preventDefault(); close(); return; }
    if (e.key === 'ArrowLeft') { e.preventDefault(); show(current - 1); return; }
    if (e.key === 'ArrowRight') { e.preventDefault(); show(current + 1); return; }
    if (e.key === 'Tab') {
      var f = [closeBtn, prevBtn, stage, nextBtn];
      var first = f[0];
      var last = f[f.length - 1];
      if (f.indexOf(document.activeElement) === -1) { e.preventDefault(); first.focus(); }
      else if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });

  // Swipe left / right on touch screens to change screen
  var sx = 0, sy = 0;
  stage.addEventListener('touchstart', function (e) {
    sx = e.changedTouches[0].clientX;
    sy = e.changedTouches[0].clientY;
  }, { passive: true });
  stage.addEventListener('touchend', function (e) {
    var dx = e.changedTouches[0].clientX - sx;
    var dy = e.changedTouches[0].clientY - sy;
    if (Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 1.8) show(current + (dx < 0 ? 1 : -1));
  }, { passive: true });
})();
