// turns a pre-rendered part as the page scrolls, or when you drag it.
// markup: <div class="spin" data-part="turret" data-frames="48"><img ...></div>
(function () {
  var still = window.matchMedia('(prefers-reduced-motion: reduce)');

  // phones get smaller sheets so the page stays light on memory
  var small = window.matchMedia('(max-width: 840px)').matches ? '-s' : '';

  function setup(box) {
    var COLS = +box.dataset.cols || 4, PER_SHEET = +box.dataset.per || 12, once = box.dataset.mode === 'once';
    var part = box.dataset.part, total = +box.dataset.frames, perPage = +box.dataset.turns || 1;
    var first = box.querySelector('img'), canvas, ctx, w, h;
    var sheets = [], left = Math.ceil(total / PER_SHEET);
    var pos = 0, target = 0, drag = 0, speed = 0, held = false, lastX = 0, shown = -1, running = false, intro = 0, last = 0;

    function scrollPart() {
      if (still.matches) return once ? total - 1 : 0;
      var r = box.getBoundingClientRect();
      // the layout falls into place on load, and lifts off again as it scrolls away
      if (once) return (total - 1) * (1 - Math.max(0, Math.min(1, (window.innerHeight * 0.12 - r.top) / r.height)));
      return (1 - (r.top + r.height / 2) / window.innerHeight) * total * perPage * 0.55;
    }
    function draw() {
      var i = once ? Math.max(0, Math.min(total - 1, Math.round(pos))) : ((Math.round(pos) % total) + total) % total;
      if (i === shown) return;
      shown = i;
      var n = i % PER_SHEET;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      // settled: use the sharp full-size picture
      if (once && i === total - 1) return ctx.drawImage(first, 0, 0);
      ctx.drawImage(sheets[Math.floor(i / PER_SHEET)], (n % COLS) * w, Math.floor(n / COLS) * h, w, h, 0, 0, canvas.width, canvas.height);
    }
    function tick(now) {
      // steps in 60ths of a second, so slow devices finish on time too
      var k = Math.max(0.2, Math.min(12, (now - last) / 16.7)); last = now;
      if (!held) { drag += speed * k; speed *= Math.pow(0.94, k); intro *= Math.pow(0.95, k); }
      target = scrollPart() + drag - intro;
      pos += (target - pos) * (1 - Math.pow(held ? 0.4 : 0.84, k));
      draw();
      if (held || Math.abs(target - pos) > 0.05 || Math.abs(speed) > 0.02 || intro > 0.05) requestAnimationFrame(tick);
      else running = false;
    }
    function wake() { if (canvas && !running) { running = true; last = performance.now(); requestAnimationFrame(tick); } }

    function ready() {
      canvas = document.createElement('canvas');
      w = Math.round(sheets[0].naturalWidth / COLS);
      h = Math.round(sheets[0].naturalHeight / 3);
      canvas.width = once ? first.naturalWidth : w;
      canvas.height = once ? first.naturalHeight : h;
      ctx = canvas.getContext('2d');
      canvas.setAttribute('role', 'img');
      canvas.setAttribute('aria-label', first.alt);
      if (!first.alt) canvas.setAttribute('aria-hidden', 'true');
      intro = still.matches ? 0 : once ? total - 1 : total * 0.5;
      pos = scrollPart() - intro;
      draw();
      first.replaceWith(canvas);
      box.classList.add('is-live');
      window.addEventListener('scroll', wake, { passive: true });
      window.addEventListener('resize', wake);
      if (box.hasAttribute('data-drag')) {
        canvas.addEventListener('pointerdown', function (e) { held = true; speed = 0; lastX = e.clientX; canvas.setPointerCapture(e.pointerId); wake(); });
        canvas.addEventListener('pointermove', function (e) {
          if (!held) return;
          speed = (e.clientX - lastX) / canvas.clientWidth * total * 0.9;
          drag += speed; lastX = e.clientX;
        });
        ['pointerup', 'pointercancel'].forEach(function (n) { canvas.addEventListener(n, function () { held = false; if (still.matches) speed = 0; }); });
      }
      wake();
    }
    function load() {
      for (var s = 0, n = left; s < n; s++) {
        sheets[s] = new Image();
        sheets[s].onload = function () { if (--left === 0) (first.complete && first.naturalWidth ? ready() : first.addEventListener('load', ready, { once: true })); };
        sheets[s].src = 'images/spin/' + part + small + '-' + s + '.webp';
      }
    }
    if (!('IntersectionObserver' in window)) return load();
    var io = new IntersectionObserver(function (en) { if (en[0].isIntersecting) { io.disconnect(); load(); } }, { rootMargin: '300px' });
    io.observe(box);
  }
  document.querySelectorAll('.spin').forEach(setup);
})();
