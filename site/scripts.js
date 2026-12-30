/* Matrix rain that spells the name. Falling columns of 0s and 1s leave a lit
   character wherever they cross a letter of the heading, so the name rains in. */
(function () {
  'use strict';
  var canvas = document.getElementById('rain');
  var hero = document.getElementById('top');
  var name = document.getElementById('name');
  var ctx = canvas.getContext && canvas.getContext('2d');
  if (!ctx) return;

  var still = matchMedia('(prefers-reduced-motion: reduce)');
  var W, H, cell, cols, rows, mask, tone, lit, digit, drops, sprites, dpr, calm;
  var visible = true, frame = 0, last = 0;
  // The first five are the rain. The last four color the name from top to bottom.
  var SHADES = ['#17164a', '#2a3aa6', '#2bd4ff', '#fff7c9', '#ffffff', '#fff27a', '#ffd21f', '#ff8f1f', '#ff4141'];

  function setup() {
    W = hero.clientWidth; H = hero.clientHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * dpr; canvas.height = H * dpr;
    var size = parseFloat(getComputedStyle(name).fontSize);
    cell = size / 16; // the pixel font is 8 dots tall, so each dot is 2 by 2 digits
    cols = Math.ceil(W / cell); rows = Math.ceil(H / cell);

    // Draw the heading once, off screen, exactly where the page puts it.
    var m = document.createElement('canvas'); m.width = W; m.height = H;
    var c = m.getContext('2d', { willReadFrequently: true });
    var box = hero.getBoundingClientRect(), style = getComputedStyle(name);
    c.font = style.fontWeight + ' ' + size + 'px "Press Start 2P", monospace';
    if ('letterSpacing' in c) c.letterSpacing = style.letterSpacing;
    c.textBaseline = 'alphabetic';
    tone = new Uint8Array(rows);
    name.querySelectorAll('span').forEach(function (s) {
      var word = s.textContent.toUpperCase(), r = s.getBoundingClientRect(), t = c.measureText(word);
      var asc = t.fontBoundingBoxAscent, desc = t.fontBoundingBoxDescent;
      var base = r.top - box.top + (r.height - asc - desc) / 2 + asc;
      c.fillText(word, r.left - box.left, base);
      for (var k = 0; k < rows; k++) {
        var part = ((k + .5) * cell - (base - size)) / size;
        if (part > -.2 && part < 1.2) tone[k] = Math.max(0, Math.min(3, part * 4 | 0));
      }
    });
    var px = c.getImageData(0, 0, W, H).data;
    mask = new Uint8Array(cols * rows); lit = new Uint8Array(cols * rows); digit = new Uint8Array(cols * rows);
    for (var y = 0; y < rows; y++) for (var x = 0; x < cols; x++) {
      var i = y * cols + x, n = 0;
      for (var a = 1; a < 4; a++) for (var b = 1; b < 4; b++) {
        var X = Math.min(W - 1, (x + a / 4) * cell | 0), Y = Math.min(H - 1, (y + b / 4) * cell | 0);
        if (px[(Y * W + X) * 4 + 3] > 120) n++;
      }
      mask[i] = n > 4 ? 1 : 0;
      digit[i] = Math.random() * 2 | 0;
    }

    // Each character in each shade is drawn once and then copied.
    sprites = SHADES.map(function (color) {
      return ['0', '1'].map(function (ch) {
        var s = document.createElement('canvas'); s.width = s.height = Math.ceil(cell * dpr);
        var g = s.getContext('2d');
        g.font = '600 ' + cell * dpr * 1.24 + 'px "JetBrains Mono", monospace';
        g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = color;
        g.fillText(ch, s.width / 2, s.height / 2 + dpr * .5);
        return s;
      });
    });
    // Keep the rain dim behind the introduction so it stays easy to read.
    var q = document.querySelector('.intro p').getBoundingClientRect();
    calm = [(q.left - box.left) / cell - 1, (q.top - box.top) / cell - 1, (q.right - box.left) / cell + 1, (q.bottom - box.top) / cell + 1];
    drops = [];
    for (var k = 0; k < cols; k++) drops.push({ y: -Math.random() * rows * .7, v: (.45 + Math.random() * .55) * Math.max(1, rows / 80), len: 6 + Math.random() * 16 | 0 });
    document.documentElement.classList.add('rain-on');
  }

  function put(shade, i, x, y) { ctx.drawImage(sprites[shade][digit[i]], x * cell, y * cell, cell, cell); }

  function draw() {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    for (var i = 0; i < lit.length; i++) if (lit[i]) put(lit[i] > 1 ? 3 : 5 + tone[i / cols | 0], i, i % cols, i / cols | 0);
    for (var x = 0; x < cols; x++) {
      var d = drops[x], head = d.y | 0;
      for (var n = 0; n < d.len; n++) {
        var y = head - n, j = y * cols + x;
        if (y < 0 || y >= rows || (n && lit[j])) continue;
        var quiet = x > calm[0] && x < calm[2] && y > calm[1] && y < calm[3];
        put(quiet ? 0 : n === 0 ? (mask[j] ? 4 : 2) : n < d.len / 2 ? 1 : 0, j, x, y);
      }
    }
  }

  function step() {
    for (var x = 0; x < cols; x++) {
      var d = drops[x], from = Math.max(0, d.y | 0);
      d.y += d.v;
      for (var y = from; y <= d.y && y < rows; y++) if (mask[y * cols + x]) lit[y * cols + x] = 2;
      if (d.y - d.len > rows) { d.y = -Math.random() * rows * .8; d.len = 6 + Math.random() * 16 | 0; }
    }
    for (var f = 0; f < lit.length; f++) if (lit[f] > 1 && Math.random() < .08) lit[f] = 1;
    for (var k = 0; k < cols * rows / 260; k++) {
      var i = Math.random() * lit.length | 0;
      digit[i] ^= 1;
    }
  }

  function tick(t) {
    frame = 0;
    if (t - last > 33) { last = t; step(); draw(); }
    run();
  }
  function run() {
    if (lit && !frame && visible && !document.hidden && !still.matches) frame = requestAnimationFrame(tick);
  }
  function start() {
    setup();
    if (still.matches) {
      for (var i = 0; i < mask.length; i++) lit[i] = mask[i];
      drops.forEach(function (d) { d.y = Math.random() * rows * 1.3; });
      draw();
    }
    run();
  }

  // The name lights up again under the pointer.
  hero.addEventListener('pointermove', function (e) {
    if (!lit) return;
    var r = hero.getBoundingClientRect(), cx = (e.clientX - r.left) / cell | 0, cy = (e.clientY - r.top) / cell | 0;
    for (var y = cy - 3; y <= cy + 3; y++) for (var x = cx - 3; x <= cx + 3; x++) {
      if (x < 0 || y < 0 || x >= cols || y >= rows) continue;
      var i = y * cols + x;
      if (mask[i]) { lit[i] = 2; digit[i] = Math.random() * 2 | 0; }
    }
  }, { passive: true });

  var timer;
  new ResizeObserver(function () {
    if (!lit || (hero.clientWidth === W && Math.abs(hero.clientHeight - H) < 2)) return;
    clearTimeout(timer); timer = setTimeout(start, 150);
  }).observe(hero);
  new IntersectionObserver(function (e) { visible = e[0].isIntersecting; run(); }).observe(hero);
  document.addEventListener('visibilitychange', run);
  still.addEventListener('change', start);

  Promise.all([document.fonts.load('400 100px "Press Start 2P"'), document.fonts.load('600 12px "JetBrains Mono"')]).then(start, start);
})();
