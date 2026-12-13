/*
 * The home screen for web-app TVs (LG webOS, Samsung Tizen), with the Android app's design and behavior (HomeView):
 *  - top: the "For You" title and the tabs (Explore, Movies, Shows); icon-only glass buttons at the right (Live TV,
 *    HDMI Inputs, Settings) and the crypto quotes at the end of the tab row;
 *  - three picks for this hour in the selected tab; the background is the focused one's photo, blurred, almost white;
 *  - the glass shelf with the apps; ↓ opens the drawer (inputs, shortcuts, weather, prices); ↑ or Back closes it;
 *  - a night look from sunset to sunrise; a screensaver after a few idle minutes.
 * The remote's arrows, OK and Back move the focus; a pointer (LG's Magic Remote) focuses what it points at.
 */
(function () {
  'use strict';

  function $(id) { return document.getElementById(id); }

  function el(tag, cls, parent, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;
    if (parent) parent.appendChild(e);
    return e;
  }

  function sym(name, parent, size) {
    var s = el('span', 'sym', parent);
    s.style.webkitMaskImage = 'url(symbols/' + name + '.png)';
    s.style.maskImage = 'url(symbols/' + name + '.png)';
    if (size) { s.style.width = size + 'px'; s.style.height = size + 'px'; }
    return s;
  }

  function coin(i, parent) {
    var c = window.COINS && window.COINS[i];
    if (!c) return;
    var ns = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 32 32');
    // Old WebKit (Tizen 2) draws an SVG without them at 300×150; the CSS still sets the size everywhere it's shown.
    svg.setAttribute('width', '15');
    svg.setAttribute('height', '15');
    for (var k = 0; k < c.length; k++) {
      var p = document.createElementNS(ns, 'path');
      p.setAttribute('d', c[k]);
      p.setAttribute('fill-rule', 'evenodd');
      svg.appendChild(p);
    }
    parent.appendChild(svg);
  }

  function hasClass(e, c) { return (' ' + e.className + ' ').indexOf(' ' + c + ' ') >= 0; }
  function setClass(e, c, on) {
    if (!e) return;
    if (on && !hasClass(e, c)) e.className = (e.className + ' ' + c).replace(/^\s+/, '');
    else if (!on && hasClass(e, c)) e.className = (' ' + e.className + ' ').replace(' ' + c + ' ', ' ').replace(/^\s+|\s+$/g, '');
  }

  var stage = $('stage'), body = document.body;

  /**
   * The 1920 × 1080 stage fills the window (on the TV it already is 1920 × 1080). A TV's window only gets shorter for
   * the keyboard (Samsung's resizes it while the city or key field has focus): there the stage keeps its width and the
   * keyboard covers its bottom, as in other apps. Fitted to the short window, it shrank into the top left beside a white
   * band (#399).
   */
  function fit() {
    var s = TV.name !== 'browser' ? window.innerWidth / 1920 : Math.min(window.innerWidth / 1920, window.innerHeight / 1080);
    stage.style.webkitTransform = stage.style.transform = s === 1 ? '' : 'scale(' + s + ')';
  }

  // MARK: - Right to left

  // In a right-to-left language (Arabic) the screen is mirrored: x is the distance from the start edge, which is the
  // left one in English and the right one in Arabic. The arrows follow it (move), and the stylesheet's .rtl rules
  // mirror what isn't placed here.
  var rtl = false;

  function direction() {
    rtl = I18N.rtl;
    setClass(body, 'rtl', rtl);
    document.documentElement.dir = rtl ? 'rtl' : 'ltr';
  }

  /** x pixels in from the start edge. */
  function startAt(node, x) {
    node.style.left = rtl ? 'auto' : x + 'px';
    node.style.right = rtl ? x + 'px' : 'auto';
  }

  /** x pixels in from the end edge. */
  function endAt(node, x) {
    node.style.left = rtl ? x + 'px' : 'auto';
    node.style.right = rtl ? 'auto' : x + 'px';
  }

  /** The arrow of a row that goes on (Search, Save): it points the way forward, which is left when mirrored. */
  function forward(parent) {
    var arrow = sym('chevron_right', parent);
    if (rtl) arrow.style.webkitTransform = arrow.style.transform = 'scaleX(-1)';
    return arrow;
  }

  /** A slide of x pixels toward the end edge, as a transform. */
  function slide(node, x) {
    node.style.webkitTransform = node.style.transform = 'translateX(' + (rtl ? -x : x) + 'px)';
  }

  // MARK: - Apps on the shelf

  /** Shelf apps in this order when installed, like the Android app: key, LG app id, name on the TV, brand gradient. */
  var SHELF = [
    ['netflix', /^netflix$/, /netflix/i, ['#0A0A0A', '#000000']],
    ['youtube', /youtube/, /^youtube$/i, ['#1C1C1E', '#09090A']],
    ['prime', /^amazon$/, /prime video|^amazon( instant)? video$/i, ['#2AA8FF', '#0A68D4']],   // not Amazon Alexa
    ['disney', /disney/, /disney/i, ['#173584', '#08143F']],
    ['max', /hbo|wbd/, /^(hbo )?max$|hbo max/i, ['#5C30E8', '#221684']],
    ['appletv', /appletv|apple\.tv/, /apple tv/i, ['#1C1C1E', '#000000']],
    ['hulu', /^hulu/, /hulu/i, ['#1CE783', '#0B8F4E']],
    ['paramount', /paramount|cbs/, /paramount/i, ['#0064FF', '#002A86']],
    ['peacock', /peacock/, /peacock/i, ['#1C1C1E', '#000000']],
    ['nfl', /nfl/, /^nfl/i, ['#013369', '#00163D']],
    ['globoplay', /globoplay/, /globoplay/i, ['#FF8A1F', '#FF2D5A']],
    ['jellyfin', /jellyfin/i, /jellyfin/i, ['#AA5CC3', '#00A4DC']],
    ['spotify', /spotify/, /spotify/i, ['#1DB954', '#0F7A36']]
  ];
  // Apps shown at once, as on Android: 8 (today's smallest tiles, 178 wide); the shelf scrolls for the rest. The
  // built-in list keeps 8 too.
  var SHELF_VISIBLE = 8, FEW_APPS = 8;

  function shelfKey(app) {
    for (var i = 0; i < SHELF.length; i++) if (SHELF[i][1].test(app.id) || SHELF[i][2].test(app.title)) return SHELF[i];
    return null;
  }

  function darken(hex, f) {
    var m = /^#?([0-9a-f]{6})$/i.exec(hex || '');
    if (!m) return '#161618';
    var n = parseInt(m[1], 16), r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    return 'rgb(' + Math.round(r * f) + ',' + Math.round(g * f) + ',' + Math.round(b * f) + ')';
  }

  /** A name that fits the tile on one line (the font shrinks for long names). */
  function wordFit(title, width, max) {
    return Math.max(18, Math.min(max, Math.floor(width * 0.8 / (Math.max(4, title.length) * 0.56))));
  }

  // MARK: - Logos

  // The TV's icons are small squares with their own background (white behind Netflix, black behind Max). Like the
  // Android app does with the TV art, the logo is lifted off it once: the background goes transparent and the rest is
  // cropped to the logo, which then fills the tile on the brand's color.
  var lifted = {};   // icon url -> {src, bg: [r, g, b], ink: luminance histogram} or false (keep the icon as it is)
  var LIFT_SIZE = 240;

  // sRGB (0-255) to linear light, computed once: lift() needs it for every pixel, and old TVs are slow at Math.pow.
  var LINEAR = [];
  for (var li = 0; li < 256; li++) LINEAR[li] = li <= 10 ? li / 255 / 12.92 : Math.pow((li / 255 + 0.055) / 1.055, 2.4);

  /** Relative luminance (0-1) of an sRGB color (whole numbers, as read from the canvas). */
  function luminance(r, g, b) {
    return 0.2126 * LINEAR[r] + 0.7152 * LINEAR[g] + 0.0722 * LINEAR[b];
  }

  function rgbOf(color) {
    var m = /^#?([0-9a-f]{6})$/i.exec(color || '');
    if (m) { var n = parseInt(m[1], 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
    m = /rgb\((\d+),\s*(\d+),\s*(\d+)\)/.exec(color || '');
    return m ? [+m[1], +m[2], +m[3]] : [0, 0, 0];
  }

  /**
   * The background of an icon whose edges change smoothly instead of being one color (Disney+'s and SkyShowtime's
   * gradients, Vodafone TV's vignette, Movistar Plus+'s grey to black on a 2019 Q70R): the colors along its four edges,
   * a little inside, for a Coons patch between them (patch()). null when an edge is clear or jumps: a picture, not a
   * background.
   */
  function ramp(px, w, h, inset) {
    var N = 16, x0 = inset, x1 = w - 1 - inset, y0 = inset, y1 = h - 1 - inset;
    if (x1 - x0 < N || y1 - y0 < N) return null;
    var sum = [0, 0, 0];
    function side(xa, ya, xb, yb) {   // N + 1 colors from (xa, ya) to (xb, yb)
      var out = [], prev = null;
      for (var s = 0; s <= N; s++) {
        var i = (Math.round(ya + s / N * (yb - ya)) * w + Math.round(xa + s / N * (xb - xa))) * 4;
        if (px[i + 3] < 250) return null;
        var c = [px[i], px[i + 1], px[i + 2]];
        if (prev && Math.max(Math.abs(c[0] - prev[0]), Math.abs(c[1] - prev[1]), Math.abs(c[2] - prev[2])) > 48) return null;
        sum[0] += c[0]; sum[1] += c[1]; sum[2] += c[2];
        out.push(prev = c);
      }
      return out;
    }
    var top = side(x0, y0, x1, y0), bottom = side(x0, y1, x1, y1), left = side(x0, y0, x0, y1), right = side(x1, y0, x1, y1);
    if (!top || !bottom || !left || !right) return null;
    // Each column's top and bottom colors, each row's left and right ones, and where it sits between the edges (0-1).
    function spread(edge, n, a, b) {
      var out = [], at = [];
      for (var z = 0; z < n; z++) {
        var t = Math.max(0, Math.min(1, (z - a) / (b - a))), f = t * N, s = Math.min(N - 1, Math.floor(f)), r = f - s;
        for (var c = 0; c < 3; c++) out.push(edge[s][c] + (edge[s + 1][c] - edge[s][c]) * r);
        at.push(t);
      }
      return {rgb: out, at: at};
    }
    var cols = spread(top, w, x0, x1), colsB = spread(bottom, w, x0, x1), rows = spread(left, h, y0, y1);
    var corners = [];
    for (var c = 0; c < 3; c++) {
      corners.push((top[0][c] + left[0][c]) / 2, (top[N][c] + right[0][c]) / 2,
        (bottom[0][c] + left[N][c]) / 2, (bottom[N][c] + right[N][c]) / 2);
    }
    var n = 4 * (N + 1);
    return {t: cols.rgb, b: colsB.rgb, l: rows.rgb, r: spread(right, h, y0, y1).rgb, u: cols.at, v: rows.at,
      corners: corners, mean: [Math.round(sum[0] / n), Math.round(sum[1] / n), Math.round(sum[2] / n)]};
  }

  /** Channel c of ramp()'s background at (x, y): the edges blended in, less the corners counted twice. */
  function patch(g, x, y, c) {
    var u = g.u[x], v = g.v[y], k = c * 4;
    return (1 - v) * g.t[x * 3 + c] + v * g.b[x * 3 + c] + (1 - u) * g.l[y * 3 + c] + u * g.r[y * 3 + c] -
      ((1 - u) * (1 - v) * g.corners[k] + u * (1 - v) * g.corners[k + 1] + (1 - u) * v * g.corners[k + 2] +
        u * v * g.corners[k + 3]);
  }

  function lift(img) {
    var w = img.naturalWidth, h = img.naturalHeight;
    if (!w || !h) return false;
    var f = Math.min(1, LIFT_SIZE / Math.max(w, h));
    w = Math.max(1, Math.round(w * f));
    h = Math.max(1, Math.round(h * f));
    var canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    var g = canvas.getContext('2d');
    var data;
    try {
      g.drawImage(img, 0, 0, w, h);
      data = g.getImageData(0, 0, w, h);
    } catch (e) {
      return false;   // a TV that doesn't let the page read its icons
    }
    var px = data.data;
    // The background: the most common color a little inside the edges (rounded icons have transparent corners).
    var votes = {}, best = null, bestN = 0, inset = Math.round(Math.min(w, h) * 0.08);
    for (var s = 0; s < 64; s++) {
      var t = s % 16 / 16, side = s >> 4;
      var x = side < 2 ? Math.round(inset + t * (w - 2 * inset)) : side === 2 ? inset : w - 1 - inset;
      var y = side < 2 ? (side === 0 ? inset : h - 1 - inset) : Math.round(inset + t * (h - 2 * inset));
      var i = (y * w + x) * 4;
      var key = px[i + 3] < 128 ? 'clear' : (px[i] >> 4) + ',' + (px[i + 1] >> 4) + ',' + (px[i + 2] >> 4);
      votes[key] = (votes[key] || 0) + 1;
      if (votes[key] > bestN) { bestN = votes[key]; best = key === 'clear' ? null : [px[i], px[i + 1], px[i + 2]]; }
    }
    // Not one color all along the edge: a gradient or a vignette, taken away pixel by pixel when it's smooth. Against
    // its near-black end, a pixel a few levels darker isn't ink (Movistar Plus+'s last rows, HBO Max's vignette).
    var grad = bestN < 64 ? ramp(px, w, h, inset) : null, under = [0, 0, 0], dark = grad ? 64 : 1;
    if (grad) best = grad.mean;
    var minX = w, minY = h, maxX = -1, maxY = -1, ink = [0, 0, 0, 0, 0, 0, 0, 0], inkSum = 0;
    for (var p = 0; p < w * h; p++) {
      var j = p * 4, a = px[j + 3] / 255;
      if (best) {
        // color to alpha: how far each channel is from the background, as a share of how far it could go, so the
        // anti-aliased edges come out as the logo's color, partly clear, without a fringe of the background
        var k = 0, c;
        for (c = 0; c < 3; c++) {
          var v = px[j + c], o = under[c] = grad ? patch(grad, p % w, (p / w) | 0, c) : best[c];
          k = Math.max(k, v > o ? (v - o) / Math.max(1, 255 - o) : (o - v) / Math.max(dark, o));
        }
        k = Math.max(0, Math.min(1, (k - 0.1) / 0.9));   // compression noise stays clear
        // Outside the edges a gradient was read on, it keeps going (Disney+'s brightens in its last rows): background.
        if (grad && (p % w < inset || p % w >= w - inset || p < inset * w || p >= (h - inset) * w)) k = 0;
        if (k > 0 && k < 1) {
          for (c = 0; c < 3; c++) px[j + c] = Math.max(0, Math.min(255, under[c] + (px[j + c] - under[c]) / k));
        }
        a *= k;
      }
      px[j + 3] = Math.round(a * 255);
      if (a > 0.3) {
        var px0 = p % w, py0 = (p / w) | 0;
        if (px0 < minX) minX = px0;
        if (px0 > maxX) maxX = px0;
        if (py0 < minY) minY = py0;
        if (py0 > maxY) maxY = py0;
        ink[Math.min(7, Math.floor(Math.sqrt(luminance(px[j], px[j + 1], px[j + 2])) * 8))] += a;
        inkSum += a;
      }
    }
    // Nothing left, or nothing taken away (a picture rather than a logo on a background): keep the icon.
    if (maxX < 0 || (maxX - minX > w * 0.96 && maxY - minY > h * 0.96)) return false;
    var crop = document.createElement('canvas');
    crop.width = maxX - minX + 1;
    crop.height = maxY - minY + 1;
    g.putImageData(data, 0, 0);
    crop.getContext('2d').drawImage(canvas, minX, minY, crop.width, crop.height, 0, 0, crop.width, crop.height);
    for (var b = 0; b < 8; b++) ink[b] /= inkSum;
    try {
      return {src: crop.toDataURL('image/png'), bg: best, ink: ink};
    } catch (e2) {
      return false;
    }
  }

  /**
   * Share of the logo that hardly shows on a tile of this luminance (YouTube's black type on a dark tile). Each bin
   * of the histogram holds the ink whose square-root luminance falls in it.
   */
  function unseen(ink, tileLum) {
    var share = 0;
    for (var b = 0; b < 8; b++) {
      var l = Math.pow((b + 0.5) / 8, 2);
      if ((Math.max(l, tileLum) + 0.05) / (Math.min(l, tileLum) + 0.05) < 1.8) share += ink[b];
    }
    return share;
  }

  function paint(box, top, bottom) {
    box.style.background = '-webkit-linear-gradient(top, ' + top + ', ' + bottom + ')';
    box.style.background = 'linear-gradient(' + top + ', ' + bottom + ')';
  }

  /** A color that is clearly a hue (Crunchyroll's orange), not black, white or a gray. */
  function colorful(rgb) {
    return Math.max(rgb[0], rgb[1], rgb[2]) - Math.min(rgb[0], rgb[1], rgb[2]) >= 96;
  }

  /**
   * The logo's box in its own proportions, as large as object-fit: contain draws it. Chrome 38 (webOS 3) ignores
   * object-fit while a tile next to it animates, and the logo stretched to its 70% x 50% box until the move ended.
   * Not laid out yet (a closed sheet): object-fit stays, and fitLogos() runs when the sheet opens.
   */
  function fitLogo(img) {
    var box = img.parentNode, bw = img.offsetWidth, bh = img.offsetHeight, nw = img.naturalWidth, nh = img.naturalHeight;
    if (!box || !bw || !bh || !nw || !nh || img.style.width) return;
    var s = Math.min(bw / nw, bh / nh);
    img.style.width = nw * s / box.offsetWidth * 100 + '%';
    img.style.height = nh * s / box.offsetHeight * 100 + '%';
  }

  function fitLogos(root) {
    var imgs = root.querySelectorAll('img.logo');
    for (var i = 0; i < imgs.length; i++) if (imgs[i].complete) fitLogo(imgs[i]);
  }

  /** own: the tile has the TV's color for the app, not one of SHELF's. */
  function showLogo(img, box, top, bottom, logo, own) {
    img.className = 'logo';
    img.onload = function () { img.onload = null; fitLogo(img); };
    img.src = logo.src;
    if (img.complete) fitLogo(img);
    var a = rgbOf(top), z = rgbOf(bottom);
    var tileLum = (luminance(a[0], a[1], a[2]) + luminance(z[0], z[1], z[2])) / 2;
    // The tile takes the icon's background when the logo only reads on it, and when that background is the brand's
    // color: LG's bgColor isn't always the icon's (Crunchyroll's is black, on an orange icon).
    if (logo.bg && ((own && colorful(logo.bg)) || unseen(logo.ink, tileLum) > 0.35)) {
      var bg = 'rgb(' + logo.bg.join(',') + ')';
      var hex = '#' + ((1 << 24) | (logo.bg[0] << 16) | (logo.bg[1] << 8) | logo.bg[2]).toString(16).slice(1);
      paint(box, bg, darken(hex, 0.93));
    }
  }

  /** An app's face: its logo on its brand color (or its name, when the icon can't be read). */
  function face(app, box, wordSize) {
    var k = shelfKey(app);
    var top = k ? k[3][0] : app.color ? darken(app.color, 0.92) : '#2A2A2E';
    var bottom = k ? k[3][1] : app.color ? darken(app.color, 0.62) : '#161618';
    paint(box, top, bottom);
    var word = el('div', 'word', box, I18N.name(app.title));
    if (wordSize) word.style.fontSize = wordSize + 'px';
    if (app.icon) {
      var img = el('img', '', box), url = app.icon;
      var show = function () {
        if (lifted[url]) { showLogo(img, box, top, bottom, lifted[url], !k); return; }
        if (lifted[url] !== false) {
          img.onload = function () {
            img.onload = null;
            if (lifted[url] === undefined) lifted[url] = lift(img);
            if (lifted[url]) showLogo(img, box, top, bottom, lifted[url], !k);
          };
        }
        img.src = url;
      };
      word.style.visibility = 'hidden';
      img.onerror = function () {
        // The TV's icon didn't load (an LG whose API is on port 3001 lists them as https on its own certificate):
        // our logo where there is one, then the name.
        if (app.logo && url !== app.logo) { url = app.logo; show(); return; }
        if (img.parentNode) img.parentNode.removeChild(img);
        word.style.visibility = '';
      };
      show();
    }
  }

  var apps = [], shelf = [], others = [], inputs = [];

  /** shelf_apps in config.properties: the shelf in that order, by id or name (part of it). */
  var WANTED = (CONFIG.shelfApps || []).map(function (s) { return s.toLowerCase(); });

  function pickShelf() {
    if (WANTED.length && Prefs.shelfConfig() !== WANTED.join(',')) {
      Prefs.set('shelf', null);
      Prefs.set('shelfConfig', WANTED.join(','));
    }
    var chosen = Prefs.shelf(), out = [];
    if (chosen) {
      for (var i = 0; i < chosen.length; i++) {
        for (var j = 0; j < apps.length; j++) if (apps[j].id === chosen[i]) { out.push(apps[j]); break; }   // one tile per id
      }
    } else if (WANTED.length) {
      for (var w = 0; w < WANTED.length; w++) {
        for (var k = 0; k < apps.length; k++) {
          var id = apps[k].id.toLowerCase(), title = apps[k].title.toLowerCase();
          if ((id.indexOf(WANTED[w]) >= 0 || title.indexOf(WANTED[w]) >= 0) && out.indexOf(apps[k]) < 0) { out.push(apps[k]); break; }
        }
      }
      if (!out.length) out = apps.slice(0, FEW_APPS);
    } else {
      for (var s = 0; s < SHELF.length && out.length < FEW_APPS; s++) {
        for (var a = 0; a < apps.length; a++) {
          if ((SHELF[s][1].test(apps[a].id) || SHELF[s][2].test(apps[a].title)) && out.indexOf(apps[a]) < 0) { out.push(apps[a]); break; }
        }
      }
      if (!out.length) out = apps.slice(0, FEW_APPS);
    }
    shelf = out;
    others = apps.filter(function (x) { return shelf.indexOf(x) < 0; });
  }

  // MARK: - Focus

  var Z = {TOP: 'top', CARDS: 'cards', SHELF: 'shelf', RACES: 'races', RACEINFO: 'raceinfo', DRAWER: 'drawer', APPS: 'apps', SETTINGS: 'settings', EDIT: 'edit', LANG: 'lang', CITY: 'city', KEY: 'key', ABOUT: 'about', LEAVE: 'leave', WALL: 'wall'};
  var st = {zone: Z.SHELF, top: 0, tab: 0, card: 0, shelf: 0, races: 0, drawer: 0, grid: 0, row: 0, edit: 0, lang: 0, city: 0, key: 0, leave: 0, wall: 0};
  var cards = [];

  /** The drawer is up for the Formula 1 row and the keys alike: both ride in it (home.css). */
  function inDrawer() { return st.zone === Z.RACES || st.zone === Z.DRAWER; }

  function sheetOpen() { return st.zone === Z.APPS || st.zone === Z.SETTINGS || st.zone === Z.EDIT || st.zone === Z.LANG || st.zone === Z.CITY || st.zone === Z.KEY || st.zone === Z.ABOUT || st.zone === Z.LEAVE || st.zone === Z.WALL || st.zone === Z.RACEINFO; }

  function updateFocus() {
    var i, list;
    if (st.top < topMin()) st.top = topMin();   // the tabs went away (picks off, List layout)
    list = $('tabs').children;
    for (i = 0; i < list.length; i++) {
      setClass(list[i], 'on', i === st.tab);
      setClass(list[i], 'focus', st.zone === Z.TOP && st.top === i);
    }
    list = $('buttons').children;
    for (i = 0; i < list.length; i++) setClass(list[i], 'focus', st.zone === Z.TOP && st.top === 3 + i);
    setClass($('quotes'), 'hide', st.zone === Z.TOP && st.top >= 3);
    layoutCards();
    list = $('cards').children;
    for (i = 0; i < list.length; i++) setClass(list[i], 'focus', st.zone === Z.CARDS && st.card === i);
    list = $('tiles').children;
    for (i = 0; i < list.length; i++) setClass(list[i], 'focus', st.zone === Z.SHELF && st.shelf === i);
    revealShelf();
    list = document.querySelectorAll('#drawer .key');
    for (i = 0; i < list.length; i++) setClass(list[i], 'focus', st.zone === Z.DRAWER && st.drawer === i);
    list = document.querySelectorAll('#racetrack .race');
    for (i = 0; i < list.length; i++) setClass(list[i], 'focus', st.zone === Z.RACES && st.races === i);
    placeRaces();
    list = document.querySelectorAll('#apps .cell');
    for (i = 0; i < list.length; i++) setClass(list[i], 'focus', st.zone === Z.APPS && st.grid === i);
    var rows = Math.max(1, Math.ceil(others.length / 5)), r = Math.floor(st.grid / 5), first = Math.max(0, Math.min(rows - 3, r - 1));
    $('apps').lastChild.style.webkitTransform = $('apps').lastChild.style.transform = 'translateY(' + (-first * 239) + 'px)';
    focusRows($('settings'), st.row, st.zone === Z.SETTINGS);
    focusRows($('shelfedit'), st.edit, st.zone === Z.EDIT);
    focusRows($('langpick'), st.lang, st.zone === Z.LANG);
    focusRows($('leavepick'), st.leave, st.zone === Z.LEAVE);
    focusRows($('wallpick'), st.wall, st.zone === Z.WALL);
    if (langHint) langHint.textContent = I18N.digits((st.lang + 1) + ' / ' + languageChoices().length) + '  ·  ' + tr('OK picks, Back cancels.');
    focusRows($('citypick'), st.city, st.zone === Z.CITY);
    focusRows($('keypick'), st.key, st.zone === Z.KEY);
    setClass(body, 'drawer-open', inDrawer());
    followSoon();
  }

  function focusRows(sheet, index, on) {
    var rows = sheet.querySelectorAll('.row');
    for (var i = 0; i < rows.length; i++) setClass(rows[i], 'focus', on && i === index);
    var holder = sheet.querySelector('.rows');
    if (!holder) return;
    var visible = 7, first = Math.max(0, Math.min(rows.length - visible, index - 3));
    holder.style.webkitTransform = holder.style.transform = 'translateY(' + (-first * 78) + 'px)';
  }

  function nearest(nodes, x) {
    var best = 0, bestD = 1e9;
    for (var i = 0; i < nodes.length; i++) {
      var r = nodes[i].getBoundingClientRect(), d = Math.abs((r.left + r.right) / 2 - x);
      if (d < bestD) { bestD = d; best = i; }
    }
    return best;
  }

  function centerX(node) {
    if (!node) return 960;
    var r = node.getBoundingClientRect();
    return (r.left + r.right) / 2;
  }

  /** The top row, as it is on screen: the tabs (Explore/Movies/Shows), then the round buttons. */
  function topNodes() {
    var out = [], tabs = $('tabs').children, buttons = $('buttons').children, i;
    for (i = 0; i < tabs.length; i++) out.push(tabs[i]);
    for (i = 0; i < buttons.length; i++) out.push(buttons[i]);
    return out;
  }

  /** The first item in the top row: 0 when the tabs are there, 3 (Live TV) when they're hidden (picks off or List). */
  function topMin() {
    return Data.hasKey() && Prefs.picks() && Prefs.layout() !== 'list' ? 0 : 3;
  }

  /** What Up lands on: the tab or round button above this item, or Live TV when the tabs aren't there. */
  function topAbove(node) {
    var min = topMin();
    return min ? min : nearest(topNodes(), centerX(node));
  }

  // MARK: - Top: title, tabs, buttons, quotes

  var TAB_KIND = [null, 'movie', 'tv'];

  function renderTop() {
    $('title').textContent = tr('For You');
    var tabs = $('tabs');
    tabs.innerHTML = '';
    var names = [tr('Explore'), tr('Movies'), tr('Shows')];
    for (var i = 0; i < 3; i++) {
      var t = el('button', 'tab', tabs, names[i]);
      hover(t, Z.TOP, i);
    }
    var buttons = $('buttons');
    buttons.innerHTML = '';
    var own = boxKey() !== 'live';
    var defs = [[own ? 'tv' : 'live_tv', own ? boxLabel() : tr('light|Live TV')], ['hdmi', tr('HDMI Inputs')], ['settings', tr('light|Settings')]];
    for (var b = 0; b < 3; b++) {
      var r = el('button', 'round' + (b === 2 ? ' last' : ''), buttons);
      sym(defs[b][0], r);
      el('div', 'tip', r, defs[b][1]);
      hover(r, Z.TOP, 3 + b);
    }
    placeButtons();
    renderStatus();
  }

  // MARK: - Status icons: Wi-Fi or Ethernet after the title (Bluetooth and a USB drive are Android's: no web API shows them)

  var network = '';

  function renderStatus() {
    var box = $('status'), titleShown = !/\b(picks-off|no-key|layout-list)\b/.test(body.className);
    box.innerHTML = '';
    if (Prefs.statusIcons() && network) sym(network, box);
    box.style.left = (76 + (titleShown ? $('title').offsetWidth + 28 : 0)) + 'px';
  }

  function updateStatus() {
    if (!Prefs.statusIcons()) { network = ''; renderStatus(); return; }
    TV.network(function (now) {
      if (now !== network) { network = now; renderStatus(); }
    });
  }

  function renderQuotes() {
    var q = $('quotes'), coins = Data.activeCoins();
    q.innerHTML = '';
    for (var i = 0; i < coins.length; i++) {
      var item = el('span', 'q', q);
      coin(coins[i], item);
      el('span', '', item, Data.compact(Data.prices[coins[i]]));
    }
  }

  // MARK: - Picks and background

  // MARK: - Look: layout, focus, background, wallpaper (Home Settings)

  /** The wallpaper in use: its entry in window.WALLPAPERS, or null when the build has none. */
  function wallpaper() {
    var list = window.WALLPAPERS || [], id = Prefs.wallpaper();
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return null;
  }

  /** Points #wall at the chosen photo (a background-image it already has is left alone). */
  function showWallpaper() {
    var w = wallpaper(), wall = $('wall');
    if (!w) return;
    if (wall.getAttribute('data-wall') !== w.id) {
      wall.setAttribute('data-wall', w.id);
      wall.style.backgroundImage = 'url(' + w.file + ')';
      wall.style.backgroundPosition = w.pos;
    }
  }

  /** The stage's look: Dock or List, Glass or Type focus, Photo (a wallpaper)/Light/Dark background. */
  function applyLook() {
    var layout = Prefs.layout(), bg = Prefs.background(), type = Prefs.focus() === 'type';
    var photo = bg === 'photo' && !!wallpaper();
    if (photo) showWallpaper();
    setClass(body, 'layout-list', layout === 'list');
    setClass(body, 'layout-dock', layout !== 'list');
    setClass(body, 'focus-type', type);
    setClass(body, 'focus-glass', !type);
    setClass(body, 'photo-wall', photo);
    setClass(body, 'bg-photo', bg === 'photo');
    setClass(body, 'bg-light', bg === 'light');
    setClass(body, 'bg-dark', bg === 'dark');
    // The apps' and the buttons' labels, the plate's material (only over a photo, in Glass) and the clock's font.
    setClass(body, 'apps-icons', Prefs.apps() === 'icons');
    setClass(body, 'apps-both', Prefs.apps() === 'both');
    setClass(body, 'apps-text', Prefs.apps() === 'text');
    setClass(body, 'controls-icons', Prefs.controls() === 'icons');
    setClass(body, 'controls-both', Prefs.controls() === 'both');
    setClass(body, 'controls-text', Prefs.controls() === 'text');
    setClass(body, 'mat-soft', photo && !type && Prefs.material() === 'soft');
    setClass(body, 'mat-frost', photo && !type && Prefs.material() === 'frost');
    setClass(body, 'mat-tint', photo && !type && Prefs.material() === 'tint');
    setClass(body, 'clock-manrope', Prefs.clockFont() === 'manrope');
    setClass(body, 'clock-geist', Prefs.clockFont() === 'geist');
    setClass(body, 'clock-newsreader', Prefs.clockFont() === 'newsreader');
    placeButtons();
  }

  /**
   * Lines the round buttons up so the last one ends at the margin: text buttons are wider than the circles. Home
   * Settings > Small clock puts the time there while the picks show (without them the big clock is on screen), and the
   * buttons make room.
   */
  function placeButtons() {
    var clock = $('smallclock'), on = Prefs.cornerClock() && !hasClass(body, 'no-picks');
    setClass(body, 'small-clock', on);
    var list = $('buttons').children, gap = body.className.indexOf('controls-both') >= 0 ? 60 : 20, total = 0, i;
    for (i = 0; i < list.length; i++) total += list[i].offsetWidth + (i ? gap : 0);
    var x = 1840 - total - (on ? clock.offsetWidth + 16 : 0);
    for (i = 0; i < list.length; i++) {
      startAt(list[i], x);   // from the start edge, as the rest: the right, or the left when mirrored
      x += list[i].offsetWidth + gap;
    }
  }

  var cardArt = [];   // each card's poster address as drawn

  function renderCards() {
    // TVmaze's picks (no TMDB key) are one list of shows: "Shows" stands alone as its name, and no tab takes focus.
    var only = Data.showsOnly();
    if (!Data.hasKey() && st.tab !== (only ? 2 : 0)) { st.tab = only ? 2 : 0; st.card = 0; }
    var list = Data.picks(TAB_KIND[st.tab]);
    var holder = $('cards'), asList = Prefs.layout() === 'list';
    setClass(body, 'no-picks', asList || !list.length);
    setClass(body, 'picks-off', asList || !Prefs.picks());
    placeButtons();   // the small clock comes and goes with the picks
    setClass(body, 'no-key', !Data.hasKey() && !only);   // as on Android: no title or tabs that could never show anything
    setClass(body, 'shows-only', only);
    if (topMin() && st.zone === Z.TOP && st.top < 3) st.top = 3;
    if (asList) {
      // The List layout is the apps and the time: no picks, but the photo stays behind them.
      cards = [];
      if (holder.children.length) holder.innerHTML = '';
      if (st.zone === Z.CARDS) st.zone = Z.SHELF;
      backdrop('');   // the photo behind the home screen is the wallpaper (#wall), not a pick's still
      return;
    }
    var same = list.length === cards.length;
    // The poster's address too: a style picked in Posters with ratings changes it for the same picks.
    for (var i = 0; same && i < list.length; i++) same = list[i].id === cards[i].id && list[i].backdrop === cards[i].backdrop && list[i].meta === cards[i].meta && Data.poster(list[i], 'w342') === cardArt[i];
    if (same && holder.children.length === list.length) return;
    cards = list;
    cardArt = [];
    holder.innerHTML = '';
    for (var c = 0; c < list.length; c++) {
      var p = list[c], card = el('div', 'card', holder);
      var img = el('div', 'img', card);
      // Narrow: the poster (the backdrop cropped without one); the wide card fades its backdrop in over it, loaded then.
      var poster = el('div', 'layer', img);
      var art = Data.poster(p, 'w342');
      cardArt.push(art);
      poster.style.backgroundImage = 'url(' + (art || Data.image(p.backdrop, 'w780')) + ')';
      if (Data.rated(art)) ratedPoster(poster, p, art);
      el('div', 'layer back', img);
      el('div', 'name', card, I18N.name(p.title));
      if (p.meta) el('div', 'meta', card, p.meta);
      hover(card, Z.CARDS, c);
    }
    st.card = Math.min(st.card, Math.max(0, list.length - 1));
    if (!list.length && st.zone === Z.CARDS) st.zone = Z.SHELF;
    backdrop('');
    updateFocus();
  }

  /**
   * RPDB's poster on a card, bottom-aligned so its scores' strip is never cropped. Where it doesn't load (a title RPDB
   * doesn't have, a key it refuses, RPDB out of reach), TMDB's as before: a failed background leaves the card empty.
   */
  function ratedPoster(node, p, art) {
    node.style.backgroundPosition = '50% 100%';
    var probe = new Image();
    probe.onerror = function () {
      Data.posterFailed(art);
      var plain = Data.poster(p, 'w342');
      for (var i = 0; i < cards.length; i++) if (cards[i] === p && cardArt[i] === art) cardArt[i] = plain;   // no need to draw the row again
      node.style.backgroundPosition = '';
      node.style.backgroundImage = 'url(' + (plain || Data.image(p.backdrop, 'w780')) + ')';
    };
    probe.src = art;
  }

  /**
   * The card with focus (st.card, also while focus is elsewhere) is the wide one, the others narrow; past the third the
   * row scrolls a card at a time (the holder slides), and the cards at the edges lose their text. Only the holder's
   * transform and the backdrop's opacity animate: the widths change at once (older TVs).
   */
  function layoutCards() {
    var holder = $('cards'), nodes = holder.children, left = 80, scroll = Math.max(0, st.card - 2) * 360;
    for (var i = 0; i < nodes.length; i++) {
      var wide = i === st.card, w = wide ? 1040 : 320, n = nodes[i], at = left - scroll;
      startAt(n, left);
      n.style.width = w + 'px';
      setClass(n, 'wide', wide);
      setClass(n, 'edge', at < 0 || at > 1740);
      if (wide && !n.getAttribute('data-back') && cards[i]) {
        n.setAttribute('data-back', '1');
        n.querySelector('.back').style.backgroundImage = 'url(' + Data.image(cards[i].backdrop, 'w1280') + ')';
      }
      left += w + 40;
    }
    slide(holder, -scroll);
  }

  var bgUrl = null, bgFront = 'bgA', bgImg = null;

  /** The focused pick's photo as the background: drawn tiny and stretched, it's already as soft as a heavy blur. */
  function backdrop(url) {
    if (url === bgUrl) return;
    bgUrl = url;
    var next = bgFront === 'bgA' ? 'bgB' : 'bgA';
    if (!url) {
      bgImg = null;
      setClass($('bgA'), 'on', false);
      setClass($('bgB'), 'on', false);
      return;
    }
    var img = new Image();
    bgImg = img;
    img.onload = function () {
      // Only the newest: two loads of the same photo (Background blur pressed twice) would both draw on `next`, and
      // the second would hide the canvas the first had just shown.
      if (bgImg !== img) return;
      var canvas = $(next), ctx = canvas.getContext('2d');
      canvas.width = 96 >> Prefs.blur();   // 96, 48 or 24 wide: the smaller, the blurrier once stretched
      canvas.height = Math.round(canvas.width * 9 / 16);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      setClass(canvas, 'on', true);
      setClass($(bgFront), 'on', false);
      bgFront = next;
    };
    img.src = url;
  }

  // As HomeView's bgFollow: the background follows the focused pick.
  var BG_FOLLOW_MS = 500, bgTimer = 0;

  /** The focused pick's photo as the background once the focus has rested on it: a quick run along the row fades once. */
  function followSoon() {
    clearTimeout(bgTimer);
    // Only the plain Photo background shows the still: a wallpaper, Light and Dark hide its canvas (home.css), so the
    // fetch and the draw would never be seen.
    if (Prefs.background() !== 'photo' || wallpaper()) return;
    bgTimer = setTimeout(function () {
      if (cards.length) backdrop(Data.image(cards[Math.min(st.card, cards.length - 1)].backdrop, 'w300'));
    }, BG_FOLLOW_MS);
  }

  function renderClock() {
    var d = new Date(), c = $('clock');
    c.firstChild.textContent = formatDate('format|h:mm', d.getTime());
    c.lastChild.textContent = formatDate('format|EEEE, MMMM d', d.getTime());
    $('smallclock').textContent = c.firstChild.textContent;
    placeButtons();   // 9:59 to 10:00: the small clock got wider
  }

  /** On the minute, so the clock never runs late (the 30-second refresh could, by up to 30 s). */
  function tickClock() {
    if (!resting()) renderClock();
    setTimeout(tickClock, 60000 - Date.now() % 60000 + 50);
  }

  // MARK: - Shelf

  var shelfFirst = 0, tileStep = 0, tileLeft = 0;

  function renderShelf() {
    if (Prefs.layout() === 'list') { renderList(); return; }
    var n = Math.min(shelf.length, SHELF_VISIBLE), gap = 48, pad = 40;
    // 16:9 tiles, as on Android: never taller than 126, and the glass keeps its bottom edge.
    var tw = Math.min(126 * 16 / 9, (1760 - Math.max(0, n - 1) * gap) / Math.max(1, n)), th = tw * 9 / 16;
    var width = n * tw + Math.max(0, n - 1) * gap, left = (1920 - width) / 2;
    var platter = $('platter');
    platter.style.display = n ? '' : 'none';
    platter.style.left = (left - pad) + 'px';
    platter.style.width = (width + 2 * pad) + 'px';
    platter.style.top = (814 + 126 - th) + 'px';
    platter.style.height = (th + 2 * pad) + 'px';
    endAt($('quotes'), 1920 - left - width);
    var tiles = $('tiles');
    tiles.innerHTML = '';
    tileStep = tw + gap;
    tileLeft = left;
    shelfFirst = Math.max(0, Math.min(shelfFirst, shelf.length - n));
    for (var i = 0; i < shelf.length; i++) {
      var t = el('div', 'tile', tiles);
      t.style.top = (854 + 126 - th) + 'px';
      t.style.width = tw + 'px';
      t.style.height = th + 'px';
      face(shelf[i], t, wordFit(shelf[i].title, tw, 30));
      if (Prefs.apps() !== 'icons') el('div', 'app-label', t, shelf[i].title);
      hover(t, Z.SHELF, i);
    }
    // More apps than fit: a small arrow inside the glass's edge on each side that has more, where no tile reaches
    // even focused (inside the screen's safe area, as on Android).
    platter.innerHTML = '';
    for (var a = 0; a < 2; a++) {
      var arrow = sym('chevron_right', platter);
      arrow.className += (a === 1) === rtl ? ' more back' : ' more';   // the arrow at the start edge points out, toward it
      startAt(arrow, (a ? width + 2 * pad - 14 : 14) - 8.5);
      arrow.style.top = (pad + th / 2 - 8.5) + 'px';
    }
    st.shelf = Math.min(st.shelf, Math.max(0, shelf.length - 1));
    placeTiles();
  }

  /** The row slides (a transform on #tiles, which old TVs animate), and the apps it takes past the glass fade out. */
  function placeTiles() {
    var row = $('tiles'), tiles = row.children, n = Math.min(shelf.length, SHELF_VISIBLE);
    for (var i = 0; i < shelf.length; i++) {
      var shown = i >= shelfFirst && i < shelfFirst + n;
      startAt(tiles[i], tileLeft + i * tileStep);
      tiles[i].style.opacity = shown ? '' : '0';
      tiles[i].style.pointerEvents = shown ? '' : 'none';
    }
    slide(row, -shelfFirst * tileStep);
    var arrows = $('platter').children;
    arrows[0].style.visibility = shelfFirst > 0 ? '' : 'hidden';
    arrows[1].style.visibility = shelfFirst + n < shelf.length ? '' : 'hidden';
  }

  /** Scrolls the shelf, one app at a time, so the focused app is shown. */
  function revealShelf() {
    if (Prefs.layout() === 'list') { placeList(); return; }
    var n = Math.min(shelf.length, SHELF_VISIBLE);
    var first = Math.max(0, Math.min(Math.max(shelfFirst, st.shelf - n + 1), Math.min(st.shelf, shelf.length - n)));
    if (first === shelfFirst || !shelf.length) return;
    shelfFirst = first;
    placeTiles();
  }

  // MARK: - List layout: the same shelf apps as rows, the time on the right, no picks

  var LIST_VISIBLE = 6, LIST_H = 104, LIST_GAP = 14, listFirst = 0;

  function renderList() {
    var platter = $('platter');
    platter.style.display = 'none';
    platter.innerHTML = '';
    $('quotes').style.right = '80px';
    var tiles = $('tiles'), left = 112, top = 148;
    tiles.innerHTML = '';
    tileStep = LIST_H + LIST_GAP;
    tileLeft = left;
    for (var i = 0; i < shelf.length; i++) {
      var t = el('div', 'tile', tiles);
      t.style.left = left + 'px';
      t.style.top = (top + i * tileStep) + 'px';
      t.style.width = '1040px';
      t.style.height = LIST_H + 'px';
      face(shelf[i], el('div', 'appicon', t), 20);
      el('div', 'name', t, shelf[i].title);
      hover(t, Z.SHELF, i);
    }
    st.shelf = Math.min(st.shelf, Math.max(0, shelf.length - 1));
    placeList();
  }

  /** Scrolls the list (a transform on #tiles) so the focused app is shown, and back up when it moves up. */
  function placeList() {
    var n = Math.min(shelf.length, LIST_VISIBLE), maxFirst = Math.max(0, shelf.length - n);
    var first = Math.max(0, Math.min(Math.max(listFirst, st.shelf - n + 1), st.shelf, maxFirst));
    listFirst = first;
    var row = $('tiles');
    row.style.webkitTransform = row.style.transform = 'translateY(' + (-first * tileStep) + 'px)';
    setClass($('tilesview'), 'fade-top', first > 0);
    setClass($('tilesview'), 'fade-bottom', first < maxFirst);
  }

  // MARK: - Drawer

  var drawerItems = [], drawerInputs = 0;

  function renderDrawer() {
    var d = $('drawer');
    d.innerHTML = '';
    drawerItems = [];
    var shown = orderedInputs();
    for (var i = 0; i < shown.length; i++) {
      var x = shown[i];
      drawerItems.push({label: x.label || tr('Live TV'), symbol: x.symbol, off: !x.connected, run: launcher(x.id, x.label)});
    }
    drawerInputs = drawerItems.length;
    drawerItems.push({label: tr('All Apps'), symbol: 'apps', run: openApps});
    drawerItems.push({label: tr('Home Settings'), symbol: 'settings', run: openSettings});
    if (TV.canOpenSettings) drawerItems.push({label: tr('TV Settings'), symbol: 'tv_settings', run: tvSettings});
    // samsung_hub_shortcut: where another tool made Free My TV the TV's Home app, the Home key no longer opens Smart
    // Hub, so the drawer keeps a way to it. A product name: not translated.
    if (TV.canOpenHub) drawerItems.push({label: 'Smart Hub', symbol: 'home', run: smartHub});
    var n = drawerItems.length, gap = 18, groupGap = 56, groups = drawerInputs > 0 && drawerInputs < n ? 2 : 1;
    var tw = Math.min(230, (1760 - Math.max(0, n - groups) * gap - (groups - 1) * groupGap) / Math.max(1, n));
    var xPos = 80;
    for (var k = 0; k < n; k++) {
      if (k === drawerInputs && k > 0) {
        xPos += groupGap - gap;
        startAt(el('div', 'row-title', d, tr('Shortcuts')), xPos + 4);
      }
      if (k === 0 && drawerInputs) startAt(el('div', 'row-title', d, tr('Inputs')), 84);
      var item = drawerItems[k], key = el('div', 'key glass' + (item.off ? ' off' : ''), d);
      startAt(key, xPos);
      key.style.width = tw + 'px';
      sym(item.symbol, key);
      el('div', 'label', key, I18N.name(item.label));
      hover(key, Z.DRAWER, k);
      xPos += tw + gap;
    }
    var band = el('div', 'races', d);
    band.id = 'races';
    el('div', 'row-title', band, tr('Formula 1'));
    el('div', 'track', band).id = 'racetrack';
    raceSig = '';   // a fresh band needs its tiles again
    renderRaces();
    renderPanels();
    updateFocus();
  }

  function renderPanels() {
    var d = $('drawer');
    var old = d.querySelectorAll('.panel');
    for (var o = 0; o < old.length; o++) d.removeChild(old[o]);
    var wx = Prefs.weather(), coins = Data.activeCoins(), qt = coins.length > 0;
    var split = 80 + 1760 * 0.585;
    if (wx) {
      var w = el('div', 'panel glass', d);
      w.id = 'weather';
      startAt(w, 80);
      w.style.width = ((qt ? split - 16 : 1840) - 80) + 'px';
      renderWeather(w);
    }
    if (qt) {
      var q = el('div', 'panel glass', d);
      q.id = 'prices';
      var left = wx ? split + 16 : 80;
      startAt(q, left);
      q.style.width = (1840 - left) + 'px';
      renderPrices(q, coins);
    }
  }

  function renderWeather(card) {
    el('div', 'head', card, Data.city || tr('Weather'));
    var w = Data.weather;
    if (!w) {
      el('div', 'cond', card, tr('No weather data right now.')).style.top = '96px';
      return;
    }
    var now = el('div', 'now', card);
    sym(Data.symbol(w.code, w.isDay), now);
    el('span', 'temp', now, Data.degrees(w.temp));
    el('div', 'cond', card, Data.condition(w.code, w.isDay));
    var parts = weatherParts(w);
    extraKey = parts.join(' · ');
    if (parts.length) extraShown = fitExtra(el('div', 'extra', card, extraKey), parts);
    else extraShown = '';
    setClass(card, 'with-extra', !!extraShown);   // the card grows the line only when it has one: otherwise, main's
    el('div', 'range', card, trf('H:{max}', {max: Data.degrees(w.max)}) + '   ' + trf('L:{min}', {min: Data.degrees(w.min)}));
    el('div', 'split', card);
    // Home Settings → Forecast: the next 6 hours or the next 5 days (the hours until a forecast has days).
    var days = Prefs.forecast() === 'days' && w.days && w.days.length > 0, list = days ? w.days : w.hours, n = days ? 5 : 6;
    var hours = el('div', 'hours', card), width = parseFloat(card.style.width) - 30 - 422, hw = width / n;
    for (var i = 0; list && i < list.length && i < n; i++) {
      var h = el('div', 'hour', hours), x = list[i];
      startAt(h, hw * i);
      h.style.width = hw + 'px';
      el('div', 't', h, days ? Data.weekday(x.at) : Data.hour(x.at));
      sym(Data.symbol(x.code, days || x.day), h);
      var t = el('div', 'd', h, Data.degrees(days ? x.max : x.temp));
      if (days) el('span', 'low', t, Data.degrees(x.min));
    }
    var sun = el('div', 'sun', card);
    if (w.sunrise) { var a = el('span', '', sun); sym('sunrise', a); a.appendChild(document.createTextNode(trf('Sunrise {time}', {time: Data.time(w.sunrise)}))); }
    if (w.sunset) { var b = el('span', '', sun); sym('sunset', b); b.appendChild(document.createTextNode(trf('Sunset {time}', {time: Data.time(w.sunset)}))); }
  }

  var extraShown = '', extraKey = '';

  /**
   * The line under the condition, part by part: rain in the next two hours, the UV index by day, the air quality from
   * moderate up. Empty when it has nothing to say (no rain coming, night, clean air): then the card is the one on main.
   */
  function weatherParts(w) {
    var parts = [], rain = Data.rainIn(Date.now());
    // 0: it rains now, which the line above says; -1: no rain in the two hours ahead; null: the forecast doesn't reach.
    if (rain > 0) parts.push(trf('Rain in ~{time}', {time: trf('{n} min', {n: Math.max(5, Math.round(rain / 5) * 5)})}));
    if (w.uv >= 3 && w.isDay) parts.push(trf('UV {n}', {n: Math.round(w.uv)}));   // the day's highest, so not at night
    var air = Data.air;
    // 51 is where the US AQI says moderate: good air is what a weather card needn't spell out.
    if (air && air.aqi !== null && air.aqi !== undefined && air.aqi >= 51) parts.push(trf('AQI {n}', {n: Math.round(air.aqi)}));
    return parts;
  }

  /** Never a cut at the edge: the line is set smaller first, and then its last part goes (the air quality, then the UV). */
  function fitExtra(line, parts) {
    var sizes = [21, 19];
    for (var i = 0; i < sizes.length; i++) {
      line.style.fontSize = sizes[i] + 'px';
      if (line.scrollWidth <= line.clientWidth + 1) return line.textContent;
    }
    while (parts.length > 1 && line.scrollWidth > line.clientWidth + 1) {
      parts.pop();
      line.textContent = parts.join(' · ');
    }
    return line.textContent;
  }

  // "Rain in ~40 min" counts down between forecasts: the card is drawn again when its line would read otherwise.
  setInterval(function () {
    if (!resting() && Prefs.weather() && Data.weather && weatherParts(Data.weather).join(' · ') !== extraKey) renderPanels();
  }, 60000);

  function renderPrices(card, coins) {
    el('div', 'head', card, tr('Crypto'));
    var stale = Data.staleness(Data.pricesAt, 5 * 60000);
    el('div', 'side', card, stale ? trf('quotes|{ago}', {ago: stale}) : tr('24h change'));
    for (var j = 0; j < coins.length; j++) {
      var i = coins[j], row = el('div', 'coin', card);
      row.style.top = (86 + 52 * j) + 'px';
      coin(i, row);
      el('span', 'n', row, Data.coinName(i));
      el('span', 'p', row, Data.money(Data.prices[i]));
      var ch = Data.changes[i];
      if (!isNaN(ch)) el('span', 'c ' + (ch >= 0 ? 'up' : 'down'), row, Data.change(ch));
    }
  }

  // MARK: - Formula 1 row

  var RACE_W = 340, RACE_GAP = 14, RACE_VISIBLE = 5, raceNodes = [], raceSig = '';

  /** The race the row rests on when the drawer opens: the last one run, or the next one, or the first. */
  function currentRace() {
    var list = Data.races || [], i, last = -1;
    for (i = 0; i < list.length; i++) if (list[i].podium.length) last = i;
    if (last >= 0) return last;
    for (i = 0; i < list.length; i++) if (list[i].date > Date.now()) return i;
    return 0;
  }

  /** A race that's under way (or over): its result is what the tile shows, not the weekend's times. */
  function raceRan(r) { return r.podium.length > 0 || (r.at > 0 && r.at < Date.now()); }

  /** A session's name: practice keeps its short form, which reads the same in every language; the rest are words. */
  function sessionLabel(k) {
    if (k === 'fp1') return 'FP1';
    if (k === 'fp2') return 'FP2';
    if (k === 'fp3') return 'FP3';
    if (k === 'q') return tr('Qualifying');
    if (k === 'sq') return tr('Sprint qualifying');
    if (k === 'sprint') return tr('Sprint');
    return tr('Race');
  }

  /** One tile per race of the season: its podium, or the weekend's sessions until it's been run. */
  function renderRaces() {
    var band = $('races'), track = $('racetrack'), list = Data.races || [];
    if (!band || !track) return;
    setClass(band, 'hide', !list.length);
    if (!list.length) { track.innerHTML = ''; raceNodes = []; raceSig = ''; return; }
    var sig = I18N.lang + '|' + Data.racesVersion;
    if (sig === raceSig) return;
    raceSig = sig;
    track.innerHTML = '';
    raceNodes = [];
    for (var i = 0; i < list.length; i++) {
      var r = list[i], t = el('div', 'race glass', track), p, x, row;
      t.style.left = (i * (RACE_W + RACE_GAP)) + 'px';
      var top = el('div', 'top', t);
      el('span', 'num', top, String(r.round));
      el('span', 'where', top, r.city || r.country);
      el('div', 'name', t, r.name);
      el('div', 'date', t, r.date ? formatDate('format|EEEE, MMMM d', r.date) : '');
      var rows = el('div', 'podium', t);
      if (raceRan(r)) {
        for (p = 0; p < r.podium.length; p++) {
          x = r.podium[p];
          if (!x) continue;
          row = el('div', 'place', rows);
          el('span', 'bar', row).style.background = Data.teamColor(x.teamId || x.team);
          el('span', 'p', row, String(x.p));
          el('span', 'code', row, x.code);
          var who = el('span', 'who', row, x.name);
          if (x.teamName) el('span', 'team', who, x.teamName);
        }
      } else {
        // The weekend as it runs: the race itself is the tile's date line, so it isn't listed twice.
        for (p = 0; p < r.sessions.length; p++) {
          x = r.sessions[p];
          if (x.k === 'race') continue;
          row = el('div', 'sess', rows);
          el('span', 'l', row, sessionLabel(x.k));
          el('span', 't', row, x.at ? Data.weekday(x.at) + ' ' + Data.time(x.at) : '');
        }
      }
      hover(t, Z.RACES, i);
      raceNodes.push(t);
    }
    track.style.width = (list.length * (RACE_W + RACE_GAP)) + 'px';
    st.races = Math.max(0, Math.min(st.races, list.length - 1));
    placeRaces();
    if (inDrawer()) updateFocus();   // new tiles carry no focus class yet
  }

  /** Slides the row (a transform on #racetrack) so the focused race is among the five on screen. */
  function placeRaces() {
    var track = $('racetrack'), n = raceNodes.length;
    if (!track || !n) return;
    var max = Math.max(0, n - RACE_VISIBLE), first = Math.max(0, Math.min(max, st.races - 2));
    track.style.webkitTransform = track.style.transform = 'translateX(' + (-first * (RACE_W + RACE_GAP)) + 'px)';
  }

  /** Where a race tile sits, left to right, once the row is in place: the drawer moves it, not the layout. */
  function raceX(i) {
    var first = Math.max(0, Math.min(Math.max(0, raceNodes.length - RACE_VISIBLE), st.races - 2));
    return 80 - first * (RACE_W + RACE_GAP) + (raceNodes[i] ? raceNodes[i].offsetLeft : 0) + RACE_W / 2;
  }

  function openDrawer() {
    if (!drawerItems.length) return;
    var tiles = $('tiles').children, keys = document.querySelectorAll('#drawer .key');
    st.drawer = Math.min(drawerItems.length - 1, nearest(keys, centerX(tiles[st.shelf])));
    // The season is the row to land on, right under the keys: the race just run is the one to see.
    if (raceNodes.length) { st.races = currentRace(); st.zone = Z.RACES; }
    else st.zone = Z.DRAWER;
    updateFocus();
  }

  function closeDrawer() {
    var keys = document.querySelectorAll('#drawer .key');
    var from = st.zone === Z.RACES && raceNodes.length ? raceX(st.races) : centerX(keys[st.drawer]);
    st.zone = Z.SHELF;
    if (shelf.length) st.shelf = nearest($('tiles').children, from);
    updateFocus();
  }

  // MARK: - One race: its classification, or the weekend's timetable before it's run

  var shownRace = null;

  /** The window: two columns of finishers, or, before the race, when each session starts (in the TV's own time). */
  function renderRaceInfo(r, results) {
    var box = $('raceinfo').firstChild, i, x, row;
    box.innerHTML = '';
    el('div', 'title', box, r.name);
    el('div', 'f1when', box, (r.city || r.country) + (r.date ? '  ·  ' + formatDate('format|EEEE, MMMM d', r.date) : ''));
    var cols = el('div', 'f1cols', box), left = el('div', 'f1col a', cols), right = el('div', 'f1col b', cols);
    if (!raceRan(r)) {
      // Three sessions beside two, so the columns end level; each line's height is home.css's own.
      var n = r.sessions.length, first = Math.ceil(n / 2);
      for (i = 0; i < n; i++) {
        x = r.sessions[i];
        row = el('div', 'f1sess', i < first ? left : right);
        el('span', 'l', row, sessionLabel(x.k));
        el('span', 't', row, x.at ? Data.weekday(x.at) + ' ' + Data.time(x.at) : '');
      }
      cols.style.height = (first * 60) + 'px';
      el('div', 'hint', box, tr('Back closes.'));
      return;
    }
    var list = results && results.length ? results : r.podium, half = Math.ceil(list.length / 2);
    for (i = 0; i < list.length; i++) {
      x = list[i];
      row = el('div', 'f1res', i < half ? left : right);
      el('span', 'p', row, x.p ? String(x.p) : '');
      el('span', 'bar', row).style.background = Data.teamColor(x.teamId || x.team);
      el('span', 'code', row, x.code);
      var who = el('span', 'who', row, x.full || x.name);
      if (x.teamName) el('span', 'team', who, x.teamName);
      el('span', 'time', row, x.time || '');
    }
    cols.style.height = (half * 52) + 'px';
    el('div', 'hint', box, tr('Back closes.'));
  }

  function openRaceInfo(r) {
    if (!r) return;
    shownRace = r;
    st.zone = Z.RACEINFO;
    renderRaceInfo(r, null);
    setClass($('raceinfo'), 'open', true);
    updateFocus();
    if (!raceRan(r)) return;
    // The podium already there is shown meanwhile; the rest of the field comes in a moment.
    Data.raceResults(r, function (list) {
      if (st.zone === Z.RACEINFO && shownRace === r && list && list.length) renderRaceInfo(r, list);
    });
  }

  function closeRaceInfo() {
    shownRace = null;
    setClass($('raceinfo'), 'open', false);
    st.zone = Z.RACES;
    updateFocus();
  }

  // MARK: - All Apps

  function renderApps() {
    var sheet = $('apps');
    sheet.firstChild.textContent = tr('All Apps');
    var grid = sheet.lastChild;
    grid.innerHTML = '';
    for (var i = 0; i < others.length; i++) {
      var r = Math.floor(i / 5), c = i % 5, cell = el('div', 'cell', grid);
      startAt(cell, 130 + c * 340);
      cell.style.top = (196 + r * 239) + 'px';
      face(others[i], el('div', 'face', cell), wordFit(others[i].title, 300, 34));
      el('div', 'label', cell, I18N.name(others[i].title));
      hover(cell, Z.APPS, i);
    }
  }

  function openApps() {
    renderApps();
    st.zone = Z.APPS;
    st.grid = 0;
    setClass($('apps'), 'open', true);
    fitLogos($('apps'));
    updateFocus();
  }

  function closeSheets() {
    setClass($('apps'), 'open', false);
    setClass($('settings'), 'open', false);
    setClass($('shelfedit'), 'open', false);
    setClass($('langpick'), 'open', false);
    setClass($('about'), 'open', false);
    closeField('citypick');
    closeField('keypick');
    setClass($('citypick'), 'open', false);
    setClass($('keypick'), 'open', false);
    setClass($('leavepick'), 'open', false);
    shownRace = null;
    setClass($('raceinfo'), 'open', false);
    if (st.zone === Z.WALL) cancelWallpaper(true);
    setClass($('wallpick'), 'open', false);
    langHint = null;
    st.zone = Z.SHELF;
    updateFocus();
  }

  // MARK: - Home Settings

  function settingRows() {
    var unit = Prefs.temperature(), theme = Prefs.theme(), clock = Prefs.clockFormat();
    var auto = tr('Automatic'), picked = pickedLanguage();
    var rows = [
      {label: tr('Language'), value: picked === 'auto' ? auto : I18N.languageName(picked), opens: true, language: true,
        step: function (d) { if (d >= 0) openLanguages(); }},
      {label: tr('Temperature'), value: unit === 'C' ? '°C' : unit === 'F' ? '°F' : tr('unit|Automatic'),
        step: function (d) { cycle('temperature', ['auto', 'C', 'F'], unit, d); renderPanels(); }},
      {label: tr('Theme'), value: theme === 'light' ? tr('Light') : theme === 'dark' ? tr('Dark') : theme === 'schedule' ? tr('Schedule') : auto,
        step: function (d) { cycle('theme', ['auto', 'light', 'dark', 'schedule'], theme, d); checkNight(); }},
      {label: tr('Background blur'), value: [tr('blur|Low'), tr('blur|Medium'), tr('blur|High')][Prefs.blur()],
        step: function (d) { Prefs.set('blur', (Prefs.blur() + (d || 1) + 3) % 3); var u = bgUrl; bgUrl = null; backdrop(u); }},
      {label: tr('Clock'), value: clock === '24' ? tr('24 hours') : clock === '12' ? tr('12 hours') : auto,
        step: function (d) {
          cycle('clockFormat', ['auto', '24', '12'], clock, d);
          I18N.setClock(Prefs.clockFormat());
          renderClock();
          renderPanels();
        }},
      {label: tr('Small clock'), toggle: Prefs.cornerClock(),
        step: function () { Prefs.set('cornerClock', !Prefs.cornerClock()); placeButtons(); }},
      {label: tr('Dim'), value: dimName(),
        step: function (d) { cycle('dim', ['off', 'low', 'medium', 'high', 'auto'], Prefs.dim(), d); applyDim(); }},
      {label: tr('Screensaver'), value: saverMode() === 'clock' ? tr('Clock') : tr('Photos'),
        step: function (d) { cycle('saver', ['photos', 'clock'], saverMode(), d); }},
      {label: tr('Picks per tab'), value: String(I18N.digits(Prefs.cards())),
        step: function (d) { Prefs.set('cards', 3 + (Prefs.cards() - 3 + (d || 1) + 4) % 4); renderCards(); }},
      {label: tr('Cartoons and anime'), toggle: !Prefs.hideAnimation(),
        step: function () { Prefs.set('hideAnimation', !Prefs.hideAnimation()); Data.refresh(); }},
      // Trakt, with the person's own API app in config.properties: OK signs in with a code, or (twice) out.
      Trakt.available() ? {label: 'Trakt', value: traktValue(), okOnly: true, step: traktOk} : null,
      {label: tr('Watch from the screensaver'), toggle: Prefs.saverWatch(),
        step: function () { Prefs.set('saverWatch', !Prefs.saverWatch()); }},
      {label: tr('Layout'), value: Prefs.layout() === 'list' ? tr('List') : tr('Dock'),
        step: function (d) { cycle('layout', ['dock', 'list'], Prefs.layout(), d); renderAll(); }},
      {label: tr('Focus'), value: Prefs.focus() === 'type' ? tr('Type') : tr('Glass'),
        step: function (d) { cycle('focus', ['glass', 'type'], Prefs.focus(), d); renderAll(); }},
      {label: tr('Material'), value: valueName(Prefs.material()),
        dim: !materialApplies(),
        step: function (d) { cycle('material', ['soft', 'frost', 'tint'], Prefs.material(), d); applyLook(); }},
      {label: tr('Background'), value: Prefs.background() === 'light' ? tr('Light')
        : Prefs.background() === 'dark' ? tr('Dark') : tr('Photo'),
        step: function (d) { cycle('background', ['photo', 'light', 'dark'], Prefs.background(), d); applyLook(); renderAll(); }},
      {label: tr('Wallpaper'), value: wallpaper() ? wallpaper().name : '', opens: true, wallpaper: true,
        step: function (d) { if (d >= 0) openWallpapers(); }},
      {label: tr('Rotation'), value: valueName(Prefs.rotation()),
        step: function (d) { cycle('rotation', ['off', 'open', 'five', 'quarter', 'hourly', 'daily'], Prefs.rotation(), d); }},
      {label: tr('Apps'), value: valueName(Prefs.apps()),
        step: function (d) { cycle('apps', ['icons', 'both', 'text'], Prefs.apps(), d); renderAll(); }},
      {label: tr('Home controls'), value: valueName(Prefs.controls()),
        step: function (d) { cycle('controls', ['icons', 'both', 'text'], Prefs.controls(), d); applyLook(); }},
      {label: tr('Font'), value: clockFontName(Prefs.clockFont()),
        step: function (d) { cycle('clockFont', ['inter', 'manrope', 'geist', 'newsreader'], Prefs.clockFont(), d); applyLook(); }},
      {label: tr('Status icons'), toggle: Prefs.statusIcons(),
        step: function () { Prefs.set('statusIcons', !Prefs.statusIcons()); updateStatus(); }},
      {label: tr('Weather widget'), toggle: Prefs.weather(),
        step: function () { Prefs.set('weather', !Prefs.weather()); renderPanels(); }},
      {label: tr('City'), value: Prefs.city() || '—', opens: true, city: true,
        step: function (d) { if (d >= 0) openCities(); }},
      {label: tr('Forecast'), value: Prefs.forecast() === 'days' ? tr('Next days') : tr('Next hours'),
        step: function (d) { cycle('forecast', ['hours', 'days'], Prefs.forecast(), d); renderPanels(); }},
      {label: tr('Movies and shows'), toggle: Prefs.picks(),
        step: function () { Prefs.set('picks', !Prefs.picks()); renderAll(); }},
      {label: tr('Quotes widget'), toggle: Prefs.quotes(),
        step: function () { Prefs.set('quotes', !Prefs.quotes()); Data.settingsChanged(); }}
    ];
    var names = ['Bitcoin', 'Ethereum', 'Solana', tr('Dollar')];
    var count = Data.dollarRow() ? 4 : 3;
    for (var i = 0; i < count; i++) {
      (function (i) {
        rows.push({label: names[i], toggle: Prefs.quotes() && Prefs.coin(i), dim: !Prefs.quotes(),
          step: function () { if (Prefs.quotes()) { Prefs.setCoin(i, !Prefs.coin(i)); Data.settingsChanged(); } }});
      })(i);
    }
    rows.push({label: tr('TMDB key'), value: Prefs.tmdbKey().length >= 4 ? '•••• ' + Prefs.tmdbKey().slice(-4) : tr('Not set'), opens: true, tmdb: true,
      step: function (d) { if (d >= 0) openKey('tmdb'); }});
    if (Data.immichServer()) {
      rows.push({label: tr('Immich key'), value: Prefs.immichKey().length >= 4 ? '•••• ' + Prefs.immichKey().slice(-4) : tr('Not set'), opens: true,
        immich: true, step: function (d) { if (d >= 0) openKey('immich'); }});
      if (Prefs.immichKey()) rows.push({label: tr('My Photos'), value: photoName(), step: function (d) { cyclePhotos(d); }});
    }
    // Without a key: shows from TVmaze, off until switched on here, and named since the TV then talks to it.
    if (!Data.hasKey() && !TV.oldRoots && !Data.kidsPicks) {
      rows.push({label: tr('Picks without a key'), value: Prefs.keylessPicks() ? 'TVmaze' : tr('Off'),
        step: function () { Prefs.set('keylessPicks', !Prefs.keylessPicks()); Data.keyChanged(); }});
    }
    // Watchmode: a pick opens on its title where the TV's app takes one (TV.takesTitle: Prime Video on Samsung, Prime
    // Video and Apple TV on LG, #585).
    rows.push({label: tr('Watchmode key'), value: Prefs.watchmodeKey().length >= 4 ? '•••• ' + Prefs.watchmodeKey().slice(-4) : tr('Not set'),
      opens: true, watchmode: true, step: function (d) { if (d >= 0) openKey('watchmode'); }});
    var styles = ['off', 'bar', 'blocks', 'rounded', 'boxes', 'custom'];
    var styleNames = {off: tr('Off'), bar: tr('rpdb|Dark bar'), blocks: tr('rpdb|Blocks'), rounded: tr('rpdb|Rounded blocks'),
      boxes: tr('rpdb|Boxes'), custom: tr('rpdb|Custom')};
    rows.push({label: tr('Posters with ratings'), value: styleNames[Prefs.rpdbStyle()],
      step: function (d) { cycle('rpdbStyle', styles, Prefs.rpdbStyle(), d); Data.rpdbChanged(); }});
    if (Prefs.rpdbStyle() === 'custom') {
      rows.push({label: tr('RPDB key'), value: Prefs.rpdbKey().length >= 4 ? '•••• ' + Prefs.rpdbKey().slice(-4) : tr('Not set'),
        opens: true, rpdb: true, step: function (d) { if (d >= 0) openKey('rpdb'); }});
    }
    var sv = Data.services();
    if (sv.length) {
      var someOff = false;   // only the services this TV has count
      for (var q = 0; q < sv.length; q++) someOff = someOff || (!Prefs.byName(sv[q].key) && Prefs.serviceOff(sv[q].key));   // one found by name starts off
      rows.push({label: tr('Picks from'), value: someOff ? tr('services|Some') : tr('services|All'),
        step: function () { Prefs.set('servicesOff', []); Data.settingsChanged(); }});
      for (var j = 0; j < sv.length; j++) {
        (function (key, name) {
          rows.push({label: name, toggle: !Prefs.serviceOff(key),
            step: function () { Prefs.setServiceOff(key, !Prefs.serviceOff(key)); Data.refresh(); Data.settingsChanged(); }});
        })(sv[j].key, sv[j].name);
      }
    }
    if (nuvio()) {
      var open = Prefs.openPicks();
      rows.push({label: tr('Open picks in'), value: open === 'nuvio' ? 'Nuvio' : tr('Streaming apps'),
        step: function (d) { cycle('openPicks', ['apps', 'nuvio'], open, d); }});
    }
    rows.push({label: tr('Live TV button'), value: boxLabel(),
      step: function (d) {
        var boxes = ['live', 'hdmi1', 'hdmi2', 'hdmi3', 'hdmi4'];
        if (TV.tvPlus()) boxes.push('tvplus');
        cycle('boxInput', boxes, boxKey(), d);
        renderTop();
      }});
    rows.push({label: tr('Inputs'), value: '›', inputs: true, step: function (d) { if (d >= 0) openInputsEdit(); }});
    if (TV.canReturnHome) {
      rows.push({label: tr('Home button'), value: Prefs.homeReturns() ? 'Free My TV' : tr('home|TV home screen'),
        step: function () { Prefs.set('homeReturns', !Prefs.homeReturns()); TV.returnHome(Prefs.homeReturns()); }});
    }
    rows.push({label: tr('Shelf'), value: '›', shelf: true, step: function (d) { if (d >= 0) openShelfEdit(); }});
    rows.push({label: tr('About this TV'), value: '›', about: true, step: function (d) { if (d >= 0) openAbout(); }});
    if (TV.canOpenSettings) rows.push({label: tr('TV Settings'), value: '›', step: function (d) { if (d >= 0) tvSettings(); }});
    rows = rows.filter(function (r) { return !!r; });   // rows a TV or a build doesn't have (Trakt)
    if (theme === 'schedule') {
      rows.splice(3, 0, {label: tr('Dark from'), value: clockText(Prefs.darkFrom()),
        step: function (d) { Prefs.set('darkFrom', (Prefs.darkFrom() + (d || 1) * 30 + 1440) % 1440); checkNight(); }},
        {label: tr('Dark until'), value: clockText(Prefs.darkUntil()),
        step: function (d) { Prefs.set('darkUntil', (Prefs.darkUntil() + (d || 1) * 30 + 1440) % 1440); checkNight(); }});
    }
    return rows;
  }

  function photoName() {
    var source = Prefs.photoSource();
    return source === 'default' ? tr('photos|Default') : source === 'immich' ? tr('Immich: all')
      : trf('Immich: {album}', {album: Prefs.photoAlbumName()});
  }

  /** My Photos: the picks' photos, all of Immich, then each of its albums. */
  function cyclePhotos(d) {
    var list = [{source: 'default'}, {source: 'immich'}], albums = Data.immichAlbums(), at = 0, i;
    for (i = 0; i < albums.length; i++) list.push({source: 'album', id: albums[i].id, name: albums[i].name});
    for (i = 0; i < list.length; i++) {
      if (list[i].source === Prefs.photoSource() && (list[i].source !== 'album' || list[i].id === Prefs.photoAlbum())) at = i;
    }
    var c = list[(at + (d || 1) + list.length) % list.length];
    Prefs.set('photoSource', c.source);
    Prefs.set('photoAlbum', c.id || '');
    Prefs.set('photoAlbumName', c.name || '');
    Data.immichChanged();
  }

  /** "7:00 PM" or "19:00" as the Clock row and the language say (Data.time: also right without Intl, on Tizen 2). */
  function clockText(m) {
    return Data.time(new Date(2000, 0, 1, Math.floor(m / 60), m % 60).getTime());
  }

  function cycle(name, values, current, d) {
    var i = values.indexOf(current);
    Prefs.set(name, values[(i + (d || 1) + values.length) % values.length]);
  }

  var rowsNow = [], traktLeaving = false, traktLeavingTimer = 0, traktSaid = '';

  /**
   * The Trakt row's words: the code to type while signing in, then the account's name. How a sign-in went (declined,
   * the code expired, no connection) is a toast: those lines are wider than the row in most languages.
   */
  function traktValue() {
    if (Trakt.code) return trf('{url}, code {code}', {url: Trakt.url, code: Trakt.code});
    if (Trakt.busy()) return tr('Connecting…');
    if (Trakt.signedIn()) return traktLeaving ? tr('Sign out') : Trakt.user() || tr('Signed in');
    return tr('Sign in');
  }

  /** The sign-out question is over (answered, the row left, or its toast gone): the row reads the account again. */
  function traktStays() {
    clearTimeout(traktLeavingTimer);
    if (!traktLeaving) return;
    traktLeaving = false;
    setClass($('toast'), 'on', false);
    if (st.zone === Z.SETTINGS) renderSettings();
  }

  /** OK on the Trakt row: a code to sign in with; signed in, a first OK asks, a second signs out. */
  function traktOk() {
    if (!Trakt.signedIn()) { if (!Trakt.busy()) Trakt.signIn(); return; }
    if (!traktLeaving) {
      traktLeaving = true;
      toast(trf("Sign out of {name}? The picks go back to TMDB's alone.", {name: Trakt.user() || 'Trakt'}));
      // The question lasts as long as its toast: a second OK later (or a click after the pointer came back) asks again.
      clearTimeout(traktLeavingTimer);
      traktLeavingTimer = setTimeout(traktStays, 6000);
      return;
    }
    traktStays();
    Trakt.signOut();
  }

  /** The names of the settings' values, as CleanFrame has them (Icons and text, Clear tint...). */
  function valueName(value) {
    var names = {soft: tr('Soft'), frost: tr('Frost'), tint: tr('Clear tint'), icons: tr('Icons'),
      both: tr('Icons and text'), text: tr('Text'), off: tr('Off'), daily: tr('Daily'), hourly: tr('Hourly'),
      open: tr('Each time Home opens'), five: tr('Every 5 minutes'), quarter: tr('Every 15 minutes')};
    return names[value] || value;
  }

  /** Font names are the same in every language, so the clock's three aren't translated. */
  function clockFontName(id) { return id === 'manrope' ? 'Manrope' : id === 'geist' ? 'Geist' : id === 'newsreader' ? 'Newsreader' : 'Inter'; }

  /** Material shows on the focused plate: with a wallpaper behind and the Glass focus (the Type focus has no plate). */
  function materialApplies() {
    return Prefs.background() === 'photo' && Prefs.focus() === 'glass' && !!wallpaper();
  }

  /** Left/Right on the Wallpaper row: the previous or next photo, and the Photo background to see it. */
  function stepWallpaper(d, auto) {
    var list = window.WALLPAPERS || [], i = 0;
    if (!list.length || !d) return;
    var id = Prefs.wallpaper();
    for (var k = 0; k < list.length; k++) if (list[k].id === id) i = k;
    i = (i + d + list.length) % list.length;
    Prefs.set('wallpaper', list[i].id);
    Prefs.set('wallpaperAt', Date.now());
    if (!auto) Prefs.set('background', 'photo');   // a photo picked by hand shows itself
    applyLook();
    checkNight();
  }

  var ROTATION_MS = {five: 5 * 60 * 1000, quarter: 15 * 60 * 1000, hourly: 60 * 60 * 1000, daily: 24 * 60 * 60 * 1000};

  /** Rotation: the next wallpaper once a day or once an hour, while a wallpaper is showing (as CleanFrame pauses it). */
  function checkRotation() {
    var ms = ROTATION_MS[Prefs.rotation()];
    if (!ms) return;
    var at = Prefs.wallpaperAt();
    if (!at) { Prefs.set('wallpaperAt', Date.now()); return; }
    if (Prefs.background() !== 'photo' || Date.now() - at < ms) return;
    stepWallpaper(1, true);
  }


  function renderSettings() {
    var box = $('settings').firstChild;
    box.innerHTML = '';
    var title = el('div', 'title', box);
    sym('settings', title);
    title.appendChild(document.createTextNode(tr('Home Settings')));
    var list = el('div', 'list', box), holder = el('div', 'rows', list);
    rowsNow = settingRows();
    list.style.height = Math.min(rowsNow.length, 7) * 78 + 'px';
    for (var i = 0; i < rowsNow.length; i++) {
      var r = rowsNow[i], row = el('div', 'row' + (r.dim ? ' dim' : ''), holder, I18N.name(r.label));
      if (r.toggle !== undefined) setClass(el('div', 'toggle', row), 'on', r.toggle);
      else {
        var v = el('span', 'value', row);
        if (r.value === '›') v.textContent = '›';
        else if (r.opens) { v.appendChild(document.createTextNode(I18N.name(r.value))); el('span', 'chev', v, '›'); }
        else if (r.okOnly) v.textContent = r.value;   // OK acts, the arrows don't: no chevrons
        else { el('span', 'chev', v, '‹'); v.appendChild(document.createTextNode(I18N.name(r.value))); el('span', 'chev', v, '›'); }
      }
      hover(row, Z.SETTINGS, i);
    }
    el('div', 'hint', box, tr('OK or the arrows change the value.'));
    updateFocus();
  }

  function syncSettingsRows() {
    var focusLabel = rowsNow[st.row] && rowsNow[st.row].label;
    if (settingRows().length === rowsNow.length) return;
    renderSettings();
    if (focusLabel) {
      for (var i = 0; i < rowsNow.length; i++) if (rowsNow[i].label === focusLabel) { st.row = i; break; }
    }
    st.row = Math.max(0, Math.min(rowsNow.length - 1, st.row));
    updateFocus();
  }

  function openSettings() {
    st.zone = Z.SETTINGS;
    st.row = 0;
    renderSettings();
    setClass($('settings'), 'open', true);
    updateFocus();
  }

  // MARK: - Language: a list of every catalogue in its own name, as on Android (moving through it doesn't switch the app)

  var langHint = null;

  function languageChoices() {
    return ['auto'].concat(I18N.languages());
  }

  /** The language in use: "auto", or the catalogue the setting resolved to ("pt-BR" in config.properties is "pt"). */
  function pickedLanguage() {
    return Prefs.language() === 'auto' ? 'auto' : I18N.lang;
  }

  function renderLanguages() {
    var box = $('langpick').firstChild, choices = languageChoices(), current = choices.indexOf(pickedLanguage());
    box.innerHTML = '';
    el('div', 'title', box, tr('Language'));
    var list = el('div', 'list', box), holder = el('div', 'rows', list);
    list.style.height = Math.min(choices.length, 7) * 78 + 'px';
    for (var i = 0; i < choices.length; i++) {
      var row = el('div', 'row', holder, choices[i] === 'auto' ? tr('Automatic') : I18N.languageName(choices[i]));
      if (i === current) sym('check', el('span', 'value', row));
      hover(row, Z.LANG, i);
    }
    langHint = el('div', 'hint', box);
    updateFocus();
  }

  function openLanguages() {
    setClass($('settings'), 'open', false);
    st.zone = Z.LANG;
    st.lang = Math.max(0, languageChoices().indexOf(pickedLanguage()));
    renderLanguages();
    setClass($('langpick'), 'open', true);
    updateFocus();
  }

  /** OK: the language under the focus; Back: none. Either way, back to Home Settings, on the Language row. */
  function closeLanguages(pick) {
    setClass($('langpick'), 'open', false);
    langHint = null;
    var code = languageChoices()[st.lang];
    if (pick && code !== pickedLanguage()) {
      Prefs.set('language', code);
      I18N.set(Prefs.language());
      direction();
      renderAll();
      Data.refresh();   // the picks' titles and genres come in the new language
    }
    openSettings();
    for (var i = 0; i < rowsNow.length; i++) if (rowsNow[i].language) st.row = i;
    updateFocus();
  }

  // MARK: - Text fields: typed with the TV's keyboard (the city, the TMDB key)

  /** A row with a text field; on the TV, the focus in it brings up the keyboard. */
  function textField(holder, zone, value, placeholder, label) {
    var field = el('input', '', el('div', 'row field', holder));
    field.type = 'text';
    field.value = value;
    field.placeholder = placeholder;
    field.setAttribute('aria-label', label);
    field.setAttribute('autocomplete', 'off');
    field.setAttribute('spellcheck', 'false');
    hover(field.parentNode, zone, 0);
    return field;
  }

  function fieldOf(sheet) { return $(sheet).querySelector('input'); }

  function typingIn(sheet) { var f = fieldOf(sheet); return !!f && document.activeElement === f; }

  /** Into the field: the TV shows its keyboard. */
  function openField(sheet) {
    var f = fieldOf(sheet);
    if (!f) return;
    f.focus();
    try { f.setSelectionRange(f.value.length, f.value.length); } catch (e) {}
  }

  function closeField(sheet) {
    if (typingIn(sheet)) fieldOf(sheet).blur();
  }

  // MARK: - City: typed with the TV's keyboard, found by Open-Meteo, as on Android (the weather is for its coordinates)

  var cityFound = [], cityStatus = '', cityTimer = 0, citySeq = 0;

  /** The field to type in, the Search row, then the places found. */
  function cityRows() { return 2 + cityFound.length; }

  function renderCities() {
    var box = $('citypick').firstChild, old = fieldOf('citypick'), typed = old ? old.value : '', inField = typingIn('citypick');
    box.innerHTML = '';
    el('div', 'title', box, tr('City'));
    var list = el('div', 'list', box), holder = el('div', 'rows', list);
    list.style.height = Math.min(cityRows(), 7) * 78 + 'px';
    textField(holder, Z.CITY, typed, tr("Type the city's name"), tr('City'));
    var search = el('div', 'row', holder, tr('Search'));
    forward(el('span', 'value', search));
    hover(search, Z.CITY, 1);
    for (var i = 0; i < cityFound.length; i++) {
      var row = el('div', 'row', holder, cityFound[i].label);
      hover(row, Z.CITY, 2 + i);
    }
    el('div', 'hint', box, cityStatus || tr('OK picks, Back cancels.'));
    if (inField) openField('citypick');   // a message that went away while typing: the keyboard stays
    updateFocus();
  }

  function openCities() {
    setClass($('settings'), 'open', false);
    st.zone = Z.CITY;
    st.city = 0;
    cityFound = [];
    cityStatus = '';
    $('citypick').firstChild.innerHTML = '';
    renderCities();
    setClass($('citypick'), 'open', true);
    openField('citypick');
  }

  function setCityStatus(text) {
    cityStatus = text;
    clearTimeout(cityTimer);
    // Clears only the hint: a new render would rebuild the field and interrupt the TV's keyboard while someone types.
    if (text && text !== tr('Searching…')) cityTimer = setTimeout(function () {
      cityStatus = '';
      var hint = st.zone === Z.CITY && $('citypick').querySelector('.hint');
      if (hint) hint.textContent = tr('OK picks, Back cancels.');
    }, 4000);
    if (st.zone === Z.CITY) renderCities();
  }

  function searchCity() {
    var f = fieldOf('citypick'), name = f ? f.value : '';
    closeField('citypick');
    if (!name.trim()) { st.city = 0; openField('citypick'); updateFocus(); return; }
    if (cityStatus === tr('Searching…')) return;
    setCityStatus(tr('Searching…'));
    var mine = ++citySeq;   // an answer for a sheet already closed (and opened again) is dropped
    Data.findCity(name, function (err, found) {
      if (mine !== citySeq) return;
      if (st.zone !== Z.CITY) { cityStatus = ''; return; }
      cityFound = found || [];
      if (cityFound.length) st.city = 2;   // on the first place found
      setCityStatus(err ? trf("Couldn't search now: {error}", {error: err.message}) : cityFound.length ? '' : tr('No city with that name.'));
    });
  }

  /** OK on a place: the weather moves there. Back (pick false): nothing changes. Either way, back on the City row. */
  function closeCities(pick) {
    var place = pick && cityFound[st.city - 2];
    closeField('citypick');
    setClass($('citypick'), 'open', false);
    cityFound = [];
    citySeq++;
    clearTimeout(cityTimer);
    cityStatus = '';
    if (place) {
      Prefs.setCity(place.city, place.lat, place.lon);
      Data.cityChanged();
    }
    openSettings();
    for (var i = 0; i < rowsNow.length; i++) if (rowsNow[i].city) st.row = i;
    updateFocus();
  }

  function activateCity() {
    if (st.city === 0) openField('citypick');
    else if (st.city === 1) searchCity();
    else closeCities(true);
  }

  // MARK: - TMDB and Watchmode keys: typed on the TV, so builds without one (the releases) get them too; each service
  // checks its key first. One sheet for both: keyKind says which.

  var keyStatus = '', keyWarn = false, keyTimer = 0, keySeq = 0, keyAsking = false, keyKind = 'tmdb';

  /** What the sheet says and does for keyKind (each text a literal for tools/translate.py). */
  function keyText() {
    if (keyKind === 'rpdb') {
      return {
        title: tr('RPDB key'), removeAsk: tr('Remove the RPDB key?'), checking: tr('Checking the key with RPDB…'),
        bad: tr("That doesn't look like an RPDB key."), refused: tr('RPDB refused this key.'),
        unreachable: function (e) { return trf("Couldn't reach RPDB: {error}", {error: e}); }, saved: tr('Saved. The posters change in a moment.'),
        placeholder: tr('RPDB key'), pref: 'rpdbKey', onTV: Prefs.rpdbKeyOnTV(),
        check: Data.checkRpdbKey, changed: Data.rpdbChanged,
        steps: tr("A key of your own RPDB plan, for the posters and ratings it adds. The free styles above need none.") + '\n'
          + I18N.digits(1) + '. ' + tr('Subscribe at ratingposterdb.com.') + '\n' + I18N.digits(2) + '. ' + tr('Copy the API key it gives you.')
      };
    }
    if (keyKind === 'watchmode') {
      return {
        title: tr('Watchmode key'), removeAsk: tr('Remove the Watchmode key?'), checking: tr('Checking the key with Watchmode…'),
        bad: tr("That doesn't look like a Watchmode key."), refused: tr('Watchmode refused this key.'),
        unreachable: function (e) { return trf("Couldn't reach Watchmode: {error}", {error: e}); }, saved: tr("Saved. The picks' pages arrive in a moment."),
        placeholder: tr('Watchmode key'), pref: 'watchmodeKey', onTV: Prefs.watchmodeKeyOnTV(),
        check: Data.checkWatchmodeKey, changed: Data.watchmodeKeyChanged,
        steps: tr("The key makes a pick open the title's page in its app, where the app allows it.") + '\n'
          + tr('Free, and it takes two minutes:') + '\n' + I18N.digits(1) + '. ' + tr('Create an account at api.watchmode.com.')
          + '\n' + I18N.digits(2) + '. ' + tr('Copy the API key it gives you.')
      };
    }
    if (keyKind === 'immich') {
      return {
        title: tr('Immich key'), removeAsk: tr('Remove the key'), checking: tr('Connecting…'),
        bad: tr('Immich refused this key.'), refused: tr('Immich refused this key.'),
        unreachable: function (e) { return trf("Couldn't reach Immich: {error}", {error: e}); }, saved: '',
        placeholder: tr('Immich key'), pref: 'immichKey', onTV: !!Prefs.immichKey(),
        // The server answers with the albums when it takes the key: that's the check, and the albums are the next row's choices.
        check: Data.immichKey, changed: Data.immichChanged, steps: ''
      };
    }
    return {
      title: tr('TMDB key'), removeAsk: tr('Remove the TMDB key?'), checking: tr('Checking the key with TMDB…'),
      bad: tr("That doesn't look like a TMDB key."), refused: tr('TMDB refused this key.'),
      unreachable: function (e) { return trf("Couldn't reach TMDB: {error}", {error: e}); }, saved: tr('Saved. The picks arrive in a moment.'),
      placeholder: tr('API Read Access Token or API Key'), pref: 'tmdbKey', onTV: Prefs.tmdbKeyOnTV(),
      check: Data.checkKey, changed: Data.keyChanged,
      steps: tr("The key brings the picks: what's trending on your streaming apps, with their photos on the screensaver.") + '\n'
        + tr('Free, and it takes two minutes:') + '\n' + I18N.digits(1) + '. ' + tr('Create an account at themoviedb.org.')
        + '\n' + I18N.digits(2) + '. ' + tr('Open Settings → API and request a developer key.')
    };
  }

  function keyRows() { return keyAsking ? 2 : keyText().onTV ? 3 : 2; }

  function renderKey() {
    var box = $('keypick').firstChild, old = fieldOf('keypick'), typed = old ? old.value : '', inField = typingIn('keypick');
    box.innerHTML = '';
    var kt = keyText();
    el('div', 'title', box, keyAsking ? kt.removeAsk : kt.title);
    var list = el('div', 'list', box), holder = el('div', 'rows', list);
    list.style.height = keyRows() * 78 + 'px';
    if (keyAsking) {
      hover(el('div', 'row', holder, tr('Cancel')), Z.KEY, 0);
      hover(el('div', 'row', holder, tr('Remove')), Z.KEY, 1);
      updateFocus();
      return;
    }
    var keyField = textField(holder, Z.KEY, typed, kt.placeholder, kt.title);
    // A v3 key is lowercase hex: the TV's keyboard mustn't capitalize it (the city's field wants capitals).
    keyField.setAttribute('autocapitalize', 'none');
    keyField.setAttribute('autocorrect', 'off');
    var save = el('div', 'row', holder, tr('Save'));
    forward(el('span', 'value', save));
    hover(save, Z.KEY, 1);
    if (kt.onTV) hover(el('div', 'row', holder, tr('Remove the key')), Z.KEY, 2);
    if (keyStatus) setClass(el('div', 'hint', box, keyStatus), 'warn', keyWarn);
    if (kt.steps) el('div', 'hint steps', box, kt.steps);
    if (inField) openField('keypick');
    updateFocus();
  }

  function openKey(kind) {
    keyKind = kind === 'watchmode' || kind === 'rpdb' || kind === 'immich' ? kind : 'tmdb';
    setClass($('settings'), 'open', false);
    st.zone = Z.KEY;
    st.key = 0;
    keyStatus = '';
    keyAsking = false;
    $('keypick').firstChild.innerHTML = '';
    renderKey();
    setClass($('keypick'), 'open', true);
    openField('keypick');
  }

  function setKeyStatus(text, warn) {
    keyStatus = text;
    keyWarn = !!warn;
    clearTimeout(keyTimer);
    if (text && text !== keyText().checking) keyTimer = setTimeout(function () {
      keyStatus = '';
      var line = st.zone === Z.KEY && $('keypick').querySelector('.hint:not(.steps)');
      if (line) line.parentNode.removeChild(line);
    }, 6000);
    if (st.zone === Z.KEY) renderKey();
  }

  function cleanKey(typed) {
    var key = typed.replace(/\s+/g, '');
    return /^[A-Za-z0-9._-]{16,1024}$/.test(key) ? key : '';
  }

  function saveKey() {
    var f = fieldOf('keypick'), typed = f ? f.value : '', key = cleanKey(typed);
    closeField('keypick');
    if (!typed.replace(/\s+/g, '')) { st.key = 0; openField('keypick'); updateFocus(); return; }
    var kt = keyText();
    if (keyStatus === kt.checking) return;
    if (!key) { setKeyStatus(kt.bad, true); return; }
    setKeyStatus(kt.checking);
    var mine = ++keySeq;   // an answer for a sheet already closed is dropped
    kt.check(key, function (err) {
      if (mine !== keySeq || st.zone !== Z.KEY) return;
      if (err) { setKeyStatus(err.rejected ? kt.refused : kt.unreachable(err.message), true); return; }
      Prefs.set(kt.pref, key);
      if (fieldOf('keypick')) fieldOf('keypick').value = '';
      kt.changed();
      if (keyKind === 'immich') closeKey();
      else setKeyStatus(kt.saved);
    });
  }

  /** Back to config.properties' key (none in the releases): the picks go. */
  function removeKey() {
    var kt = keyText();
    Prefs.set(kt.pref, undefined);   // left out of the saved settings
    closeKey();
    kt.changed();
  }

  /** Back on the key's row of Home Settings. */
  function closeKey() {
    closeField('keypick');
    setClass($('keypick'), 'open', false);
    keySeq++;
    clearTimeout(keyTimer);
    keyStatus = '';
    keyAsking = false;
    var f = fieldOf('keypick');
    if (f) f.value = '';
    openSettings();
    for (var i = 0; i < rowsNow.length; i++) if (rowsNow[i][keyKind]) st.row = i;
    updateFocus();
  }

  function askRemoveKey(on) {
    keyAsking = on;
    keyStatus = '';
    clearTimeout(keyTimer);
    st.key = on ? 0 : 2;
    renderKey();
  }

  function activateKey() {
    if (keyAsking) { if (st.key === 1) removeKey(); else askRemoveKey(false); }
    else if (st.key === 0) openField('keypick');
    else if (st.key === 1) saveKey();
    else askRemoveKey(true);
  }

  // MARK: - About this TV: what to quote when reporting a problem, without LG's or Samsung's slow menus

  function renderAbout(info) {
    var box = $('about').firstChild;
    box.innerHTML = '';
    el('div', 'title', box, tr('About this TV'));
    var list = el('div', 'list', box), holder = el('div', 'rows', list);
    var rows = [
      [tr('Model'), info && info.model], [tr('Firmware'), info && info.firmware], [tr('System'), info && info.system],
      [tr('IP address'), info && info.ip], [tr('Time zone'), TV.zone()], ['Free My TV', info && info.version]
    ];
    for (var i = 0; i < rows.length; i++) {
      var row = el('div', 'row', holder), label = el('span', '', row, rows[i][0]);
      fitValue(row, label, el('span', 'value', row, info ? rows[i][1] || tr('Unavailable') : '…'));
    }
    el('div', 'hint', box, tr('Back closes.'));
  }

  /** A long value (Samsung's firmware) gets smaller instead of running over its label, and ends in "…" if even the smallest size is too wide. */
  function fitValue(row, label, value) {
    var room = row.clientWidth - label.offsetWidth - 2 * 24 - 24;   // the row's padding, and a gap after the label
    for (var size = 30; value.offsetWidth > room && size > 18; size -= 2) value.style.fontSize = size - 2 + 'px';
    if (value.offsetWidth > room) { value.style.maxWidth = room + 'px'; setClass(value, 'cut', true); }
  }

  function openAbout() {
    setClass($('settings'), 'open', false);
    st.zone = Z.ABOUT;
    renderAbout(null);
    setClass($('about'), 'open', true);
    updateFocus();
    TV.about(function (info) { if (st.zone === Z.ABOUT) renderAbout(info); });
  }

  function closeAbout() {
    setClass($('about'), 'open', false);
    openSettings();
    for (var i = 0; i < rowsNow.length; i++) if (rowsNow[i].about) st.row = i;
    updateFocus();
  }

  // MARK: - Wallpaper: the photos in a list, the home screen behind shows the one under the focus

  var wallTimer = 0;

  function renderWallpapers() {
    var box = $('wallpick').firstChild, list = window.WALLPAPERS || [];
    box.innerHTML = '';
    el('div', 'title', box, tr('Wallpaper'));
    var view = el('div', 'list', box), holder = el('div', 'rows', view);
    view.style.height = Math.min(list.length, 7) * 78 + 'px';
    for (var i = 0; i < list.length; i++) {
      var row = el('div', 'row', holder, list[i].name);
      if (list[i].id === Prefs.wallpaper()) sym('check', el('span', 'value', row));
      hover(row, Z.WALL, i);
    }
    el('div', 'hint', box, tr('OK sets the wallpaper. Back keeps the last one.'));
    updateFocus();
  }

  function openWallpapers() {
    var list = window.WALLPAPERS || [];
    if (!list.length) return;
    setClass($('settings'), 'open', false);
    st.zone = Z.WALL;
    st.wall = 0;
    for (var i = 0; i < list.length; i++) if (list[i].id === Prefs.wallpaper()) st.wall = i;
    renderWallpapers();
    setClass($('wallpick'), 'open', true);
    updateFocus();
  }

  /** The photo under the focus on the home screen itself (nothing is saved); a moment after the focus settles. */
  function previewWallpaper() {
    clearTimeout(wallTimer);
    wallTimer = setTimeout(function () {
      var w = (window.WALLPAPERS || [])[st.wall], theme = Prefs.theme();
      if (!w || st.zone !== Z.WALL) return;
      var wall = $('wall');
      wall.setAttribute('data-wall', w.id);
      wall.style.backgroundImage = 'url(' + w.file + ')';
      wall.style.backgroundPosition = w.pos;
      setClass(body, 'photo-wall', true);
      setClass(body, 'bg-photo', true);
      setClass(body, 'bg-light', false);
      setClass(body, 'bg-dark', false);
      setClass(body, 'night', theme === 'dark' ? true : theme === 'light' ? false : w.tone === 'dark');
    }, 180);
  }

  /** OK: the photo under the focus becomes the wallpaper (and the Photo background); the list stays open. */
  function applyWallpaper() {
    var w = (window.WALLPAPERS || [])[st.wall];
    if (!w) return;
    clearTimeout(wallTimer);
    if (w.id !== Prefs.wallpaper() || Prefs.background() !== 'photo') {
      Prefs.set('wallpaper', w.id);
      Prefs.set('wallpaperAt', Date.now());
      Prefs.set('background', 'photo');
    }
    applyLook();
    checkNight();
    renderWallpapers();
  }

  /** Back (or any other way out): the saved look comes back; `stay` leaves the zone to the caller. */
  function cancelWallpaper(stay) {
    clearTimeout(wallTimer);
    applyLook();
    checkNight();
    if (stay) return;
    setClass($('wallpick'), 'open', false);
    openSettings();
    for (var i = 0; i < rowsNow.length; i++) if (rowsNow[i].wallpaper) st.row = i;
    updateFocus();
  }

  // MARK: - Leave Home (Samsung): Back on the first screen asks before going out to Samsung's own Home

  function openLeave() {
    var box = $('leavepick').firstChild;
    box.innerHTML = '';
    el('div', 'title', box, tr('Leave Home?'));
    var list = el('div', 'list', box), holder = el('div', 'rows', list), names = [tr('Stay'), tr('Samsung Home')];
    list.style.height = names.length * 78 + 'px';
    for (var i = 0; i < names.length; i++) hover(el('div', 'row', holder, names[i]), Z.LEAVE, i);
    st.zone = Z.LEAVE;
    st.leave = 0;
    setClass($('leavepick'), 'open', true);
    updateFocus();
  }

  // MARK: - Shelf and inputs editors: which ones, in what order

  var editKind = 'shelf';   // which editor the sheet shows: 'shelf' (apps) or 'inputs'

  function editList() {
    var ids = shelf.map(function (a) { return a.id; });
    // on the shelf in order, then the apps taken off in this session (the last one first), then the rest by name
    function rank(id) { var i = ids.indexOf(id); return i >= 0 ? i : removedAt(id) >= 0 ? 100 + removedAt(id) : 1000; }
    return {ids: ids, rows: apps.slice().sort(function (a, b) {
      var d = rank(a.id) - rank(b.id);
      return d || (a.title.toLowerCase() < b.title.toLowerCase() ? -1 : 1);
    })};
  }

  /** The inputs editor's rows: the shown ones in their order, then the hidden ones as the TV lists them. */
  function inputsEditList() {
    var shown = orderedInputs(), hidden = Prefs.inputsHidden(), rows = shown.slice();
    for (var i = 0; i < inputs.length; i++) if (hidden.indexOf(inputs[i].key) >= 0) rows.push(inputs[i]);
    return {keys: shown.map(function (x) { return x.key; }), rows: rows};
  }

  var MAX_SHELF = 9;
  var undoLog = [], removedLog = [];   // this visit to the editor: what to undo, and where taken-off apps were

  function removedAt(id) {
    for (var i = 0; i < removedLog.length; i++) if (removedLog[i].id === id) return i;
    return -1;
  }

  function renderEdit() {
    var forInputs = editKind === 'inputs';
    var box = $('shelfedit').firstChild, e = forInputs ? inputsEditList() : editList();
    box.innerHTML = '';
    var title = el('div', 'title', box);
    sym(forInputs ? 'hdmi' : 'apps', title);
    title.appendChild(document.createTextNode(forInputs ? tr('Inputs') : tr('Shelf')));
    var list = el('div', 'list', box), holder = el('div', 'rows', list);
    list.style.height = Math.min(e.rows.length, 7) * 78 + 'px';
    for (var i = 0; i < e.rows.length; i++) {
      var item = e.rows[i], at = (forInputs ? e.keys : e.ids).indexOf(forInputs ? item.key : item.id);
      var row = el('div', 'row', holder, I18N.name(forInputs ? item.label || tr('Live TV') : item.title));
      var place = el('span', 'value', row, at >= 0 ? '#' + (at + 1) : tr('shelf|Off'));
      if (at >= 0) sym('check', place).style[rtl ? 'marginRight' : 'marginLeft'] = '16px';   // shown: a check, as in the pickers
      else if (!forInputs && removedAt(item.id) >= 0) place.textContent = tr('Recently removed');
      hover(row, Z.EDIT, i);
    }
    if (!forInputs) {
      var last = undoLog[undoLog.length - 1];
      var undo = el('div', 'row' + (last ? '' : ' dim'), holder, tr('Undo'));
      if (last) el('span', 'value', undo, last.name);
      hover(undo, Z.EDIT, e.rows.length);
    }
    if (forInputs) el('div', 'hint', box, tr('OK shows or hides an input. ← → change the order.'));
    else el('div', 'hint', box, tr('OK adds or removes an app. ← → change the order.'));
    updateFocus();
  }

  function openEdit(kind) {
    setClass($('settings'), 'open', false);
    st.zone = Z.EDIT;
    st.edit = 0;
    editKind = kind;
    undoLog = [];
    removedLog = [];
    renderEdit();
    setClass($('shelfedit'), 'open', true);
    updateFocus();
  }

  function openShelfEdit() {
    openEdit('shelf');
  }

  function openInputsEdit() {
    openEdit('inputs');
  }

  function editShelf(dx) {
    var e = editList(), app = e.rows[st.edit];
    if (!app) { if (dx === 0) undoShelf(); return; }   // the row after the apps is Undo
    var ids = e.ids.slice(), at = ids.indexOf(app.id), was = removedLog.slice();
    if (dx === 0) {
      if (at >= 0) {
        if (ids.length <= 1) { toast(tr('The shelf needs at least one app.')); return; }
        ids.splice(at, 1);
        removedLog.unshift({id: app.id, at: at});
      } else {
        if (ids.length >= MAX_SHELF) { toast(tr('The shelf holds up to 9 apps.')); return; }
        var r = removedAt(app.id);
        if (r >= 0) { ids.splice(Math.min(removedLog[r].at, ids.length), 0, app.id); removedLog.splice(r, 1); }   // back where it was
        else ids.push(app.id);
      }
    } else {
      if (at < 0) return;
      var to = Math.max(0, Math.min(ids.length - 1, at + dx));
      if (to === at) return;
      ids.splice(at, 1);
      ids.splice(to, 0, app.id);
    }
    undoLog.push({ids: e.ids, removed: was, name: app.title});
    saveShelf(ids, app.id);
  }

  function undoShelf() {
    var last = undoLog.pop();
    if (!last) return;
    removedLog = last.removed;
    saveShelf(last.ids, '');
  }

  /** The shelf as these ids, everywhere it shows; the focus follows `follow` (an app id), or stays where it is. */
  function saveShelf(ids, follow) {
    Prefs.set('shelf', ids);
    pickShelf();
    Data.setApps(shelf);
    renderShelf();
    renderCards();
    var again = editList();
    for (var i = 0; follow && i < again.rows.length; i++) if (again.rows[i].id === follow) st.edit = i;
    renderEdit();
  }

  function editInputs(dx) {
    var e = inputsEditList(), x = e.rows[st.edit];
    if (!x) return;
    // The first change writes today's setup down, the Live TV switch's choice with it. So does every later one, for
    // an input the TV has started listing since: it's at the end, as the drawer shows it, and can then move or go.
    var order = (Prefs.inputsOrder() || []).slice(), hidden = Prefs.inputsHidden().slice();
    for (var k = 0; k < e.keys.length; k++) if (order.indexOf(e.keys[k]) < 0) order.push(e.keys[k]);
    if (dx === 0) {
      var at = order.indexOf(x.key);
      if (at >= 0) { order.splice(at, 1); hidden.push(x.key); }
      else {
        order.push(x.key);
        var h = hidden.indexOf(x.key);
        if (h >= 0) hidden.splice(h, 1);
      }
    } else {
      var at2 = e.keys.indexOf(x.key);
      if (at2 < 0) return;   // hidden inputs don't move
      var to = Math.max(0, Math.min(e.keys.length - 1, at2 + dx));
      if (to === at2) return;
      var at3 = order.indexOf(x.key);
      if (at3 >= 0) order.splice(at3, 1);
      var ni = order.indexOf(e.keys[to]);
      // An input the order doesn't know yet joins at the end, as the drawer shows it.
      if (ni < 0) order.push(x.key);
      else order.splice(dx > 0 ? ni + 1 : ni, 0, x.key);
    }
    Prefs.set('inputsOrder', order);
    Prefs.set('inputsHidden', hidden);
    renderDrawer();
    var again = inputsEditList();
    for (var i = 0; i < again.rows.length; i++) if (again.rows[i].key === x.key) st.edit = i;
    renderEdit();
  }

  // MARK: - Opening things

  /** Nuvio, when the TV has it: picks can open on its page there (Home Settings, Open picks in). LG only for now:
   *  Samsung's launch passes no data, so Nuvio would open on its Home. */
  function nuvio() {
    if (TV.name !== 'webos') return null;
    for (var i = 0; i < apps.length; i++) if (/nuvio/i.test(apps[i].id) || /^nuvio\b/i.test(apps[i].title)) return apps[i];
    return null;
  }

  function pickTarget(p) {
    if (!p) return null;
    // Nuvio's links take a TMDB id: TVmaze's picks (no TMDB key) open their streaming app.
    var via = Prefs.openPicks() === 'nuvio' && p.source !== 'tvmaze' ? nuvio() : null;
    var app = via || Data.appFor(p.app);
    if (!app) return null;
    // Nuvio's own link for the title, as on Android (nuvio://tmdb/movie/603); webOS apps get links as contentTarget.
    return {app: app, params: via ? {contentTarget: 'nuvio://tmdb/' + (p.kind === 'tv' ? 'series' : 'movie') + '/' + p.id} : null};
  }

  /**
   * Opens a pick's target: in Nuvio as picked, else its app, on its title where this TV's app takes one and Watchmode
   * knows it (watchmode_key; TV.takesTitle: Prime Video on Samsung, Prime Video and Apple TV on LG).
   */
  function openTarget(p, target) {
    if (!target) return;
    if (target.params || !p || !TV.takesTitle(p.app)) { launcher(target.app.id, target.app.title, target.params)(); return; }
    var mine = p.kind + ':' + p.id;
    if (lookingUp === mine) return;   // OK again while Watchmode answers (up to 4 s): one lookup, one launch
    lookingUp = mine;
    Data.titleLink(p, function (link) {
      if (lookingUp !== mine) return;   // something else was opened meanwhile: that one stays in front
      launcher(target.app.id, target.app.title, link ? {link: link, service: p.app} : null)();
    });
  }

  var lookingUp = '';   // the pick whose title Watchmode is being asked for, until something is opened

  function launcher(id, name, params) {
    return function () {
      lookingUp = '';
      TV.launch(id, params || null, function (ok) {
        if (!ok) toast(trf("Couldn't open {app}.", {app: I18N.name(name || id)}));
      });
    };
  }

  function tvSettings() {
    TV.settings(function (ok) {
      if (!ok) toast(tr("Couldn't open TV Settings"));
    });
  }

  function smartHub() {
    lookingUp = '';
    TV.smartHub(function (ok) {
      if (!ok) toast(trf("Couldn't open {app}.", {app: I18N.name('Smart Hub')}));
    });
  }

  function inputByKey(key) {
    for (var i = 0; i < inputs.length; i++) if (inputs[i].key === key) return inputs[i];
    return null;
  }

  function liveTV() {
    return inputByKey('live');
  }

  /** The drawer's inputs: the person's order (Home Settings > Inputs), one the order doesn't know yet at the end,
   *  the hidden ones out. An input the TV no longer lists keeps its place in the saved order and is skipped here. */
  function orderedInputs() {
    var order = Prefs.inputsOrder(), hidden = Prefs.inputsHidden(), out = [], placed = {}, i, x;
    if (order) {
      for (i = 0; i < order.length; i++) {
        x = inputByKey(order[i]);
        if (x && !placed[x.key] && hidden.indexOf(x.key) < 0) { out.push(x); placed[x.key] = true; }
      }
    }
    for (i = 0; i < inputs.length; i++) {
      x = inputs[i];
      if (!placed[x.key] && hidden.indexOf(x.key) < 0) { out.push(x); placed[x.key] = true; }
    }
    return out;
  }

  /** Where the HDMI Inputs button lands in the drawer: the first HDMI port shown, wherever Home Settings > Inputs put
   *  it; with none shown, the drawer's first tile. */
  function firstPort() {
    var shown = orderedInputs();
    for (var i = 0; i < shown.length; i++) if (shown[i].key !== 'live') return i;
    return 0;
  }

  /** The Live TV button's choice as this TV can open it: Samsung TV Plus kept from a TV that had it counts as Live TV
   *  here (the tip, the icon and the row's next step agree), and comes back with the app. */
  function boxKey() {
    var k = Prefs.boxInput();
    return k === 'tvplus' && !TV.tvPlus() ? 'live' : k;
  }

  /** The input the first top button opens, picked in Home Settings > Live TV button: Live TV, an HDMI port or, on
   *  Samsung, Samsung TV Plus (an app, not a source: nothing is tuned for it). */
  function boxTV() {
    var want = boxKey();
    if (want === 'tvplus') return {id: TV.tvPlus(), key: 'tvplus', label: 'Samsung TV Plus'};
    for (var i = 0; i < inputs.length; i++) if (inputs[i].key === want) return inputs[i];
    return liveTV();
  }

  /** Its name, for the button's tip and the settings row: the TV's own ("HDMI 2", or a name the person gave the input). */
  function boxLabel() {
    var box = boxTV();
    return box && box !== liveTV() && box.label ? box.label : tr('Live TV');
  }

  function activate() {
    switch (st.zone) {
      case Z.TOP:
        if (st.top < 3) return;
        if (st.top === 3) { var box2 = boxTV(); if (box2) launcher(box2.id, boxLabel())(); }
        else if (st.top === 4) { st.zone = Z.SHELF; openDrawer(); st.zone = Z.DRAWER; st.drawer = firstPort(); updateFocus(); }
        else openSettings();
        return;
      case Z.CARDS:
        openTarget(cards[st.card], pickTarget(cards[st.card]));
        return;
      case Z.SHELF:
        if (shelf[st.shelf]) launcher(shelf[st.shelf].id, shelf[st.shelf].title)();
        return;
      case Z.DRAWER:
        if (drawerItems[st.drawer]) drawerItems[st.drawer].run();
        return;
      case Z.RACES:
        openRaceInfo((Data.races || [])[st.races]);
        return;
      case Z.APPS:
        if (others[st.grid]) launcher(others[st.grid].id, others[st.grid].title)();
        return;
      case Z.SETTINGS:
        if (rowsNow[st.row]) { rowsNow[st.row].step(1); if (st.zone === Z.SETTINGS) renderSettings(); }
        return;
      case Z.EDIT:
        if (editKind === 'inputs') editInputs(0);
        else editShelf(0);
        return;
      case Z.LANG:
        closeLanguages(true);
        return;
      case Z.CITY:
        activateCity();
        return;
      case Z.KEY:
        activateKey();
        return;
      case Z.ABOUT:
        closeAbout();
        return;
      case Z.WALL:
        applyWallpaper();
        return;
      case Z.LEAVE:
        closeSheets();
        if (st.leave === 1) TV.openHome(function (ok) { if (!ok) toast(tr("Couldn't open Samsung Home")); });
        return;
    }
  }

  function selectTab(i) {
    if (i === st.tab) return;
    st.tab = i;
    // A tab opens at its first pick, its row at the start: at once, as on Android, not sliding from the last tab's place.
    st.card = 0;
    var holder = $('cards');
    holder.style.webkitTransition = holder.style.transition = 'none';
    renderCards();
    layoutCards();   // renderCards returns early when this tab's picks are the same
    void holder.offsetWidth;   // the row is laid out where it lands before the slide comes back
    holder.style.webkitTransition = holder.style.transition = '';
  }

  function move(dx, dy) {
    var tiles = $('tiles').children, cardNodes = $('cards').children;
    // Mirrored, the screen's left is the way forward: ← goes to the next one, and in the shelf's and the inputs' editors
    // to a later place (the rows they order run from the right). Settings' values keep their arrows.
    if (rtl && (st.zone === Z.SHELF || st.zone === Z.CARDS || st.zone === Z.TOP || st.zone === Z.DRAWER || st.zone === Z.APPS || st.zone === Z.EDIT)) dx = -dx;
    switch (st.zone) {
      case Z.SHELF:
        if (Prefs.layout() === 'list') {
          // List: Up/Down the apps, Right to the round buttons, Down past the last one to the drawer.
          if (dy) {
            if (dy > 0 && st.shelf >= shelf.length - 1) { openDrawer(); return; }
            if (dy < 0 && st.shelf <= 0) { st.zone = Z.TOP; st.top = 3; break; }
            st.shelf = Math.max(0, Math.min(shelf.length - 1, st.shelf + dy));
          } else if (dx > 0) { st.zone = Z.TOP; st.top = 3; }
          break;
        }
        if (dx) st.shelf = Math.max(0, Math.min(shelf.length - 1, st.shelf + dx));
        else if (dy > 0) { openDrawer(); return; }
        else if (dy < 0) {
          if (cards.length) { st.zone = Z.CARDS; st.card = nearest(cardNodes, centerX(tiles[st.shelf])); }
          else { st.zone = Z.TOP; st.top = topAbove(tiles[st.shelf]); }
        }
        break;
      case Z.CARDS:
        if (dx) st.card = Math.max(0, Math.min(cards.length - 1, st.card + dx));
        else if (dy < 0) { st.zone = Z.TOP; st.top = topAbove(cardNodes[st.card]); }
        else if (shelf.length) { st.zone = Z.SHELF; st.shelf = nearest(tiles, centerX(cardNodes[st.card])); }
        break;
      case Z.TOP:
        if (dx) {
          st.top = Math.max(topMin(), Math.min(5, st.top + dx));
          if (st.top < 3) selectTab(st.top);   // as on Apple TV: focusing a tab selects it
        } else if (dy > 0) {
          if (cards.length) { st.zone = Z.CARDS; st.card = nearest(cardNodes, centerX(topNodes()[st.top])); }
          else st.zone = Z.SHELF;
        }
        break;
      case Z.RACES:
        if (dx) st.races = Math.max(0, Math.min(raceNodes.length - 1, st.races + dx));
        else if (dy < 0) {
          // Up to the keys; ↓ has nothing below the season (the weather and prices don't take focus).
          var keys = document.querySelectorAll('#drawer .key'), best = 0, near = 1e9;
          for (var k = 0; k < keys.length; k++) {
            var d = Math.abs(keys[k].offsetLeft + keys[k].offsetWidth / 2 - raceX(st.races));
            if (d < near) { near = d; best = k; }
          }
          st.zone = Z.DRAWER;
          st.drawer = best;
        }
        break;
      case Z.DRAWER:
        if (dx) st.drawer = Math.max(0, Math.min(drawerItems.length - 1, st.drawer + dx));
        else if (dy > 0) { if (raceNodes.length) st.zone = Z.RACES; }
        else if (dy < 0) { closeDrawer(); return; }
        break;
      case Z.APPS:
        var g = st.grid + dx + dy * 5;
        if (g >= 0 && g < others.length && (dx === 0 || Math.floor(g / 5) === Math.floor(st.grid / 5))) st.grid = g;
        break;
      case Z.SETTINGS:
        if (dy) { st.row = Math.max(0, Math.min(rowsNow.length - 1, st.row + dy)); traktStays(); }   // off the row: no sign-out pending
        else if (dx && rowsNow[st.row]) {
          var r = rowsNow[st.row];
          // A row that opens a list opens toward its chevron, which points left when mirrored.
          if (r.value !== '›' && !r.okOnly) { r.step(rtl && r.opens ? -dx : dx); if (st.zone === Z.SETTINGS) renderSettings(); }
        }
        break;
      case Z.EDIT:
        var editRows = editKind === 'inputs' ? inputsEditList().rows : editList().rows;
        // the shelf's list has Undo after its apps
        if (dy) st.edit = Math.max(0, Math.min(editRows.length - (editKind === 'inputs' ? 1 : 0), st.edit + dy));
        else if (dx) { if (editKind === 'inputs') editInputs(dx); else editShelf(dx); }
        break;
      case Z.LANG:
        if (dy) st.lang = Math.max(0, Math.min(languageChoices().length - 1, st.lang + dy));
        break;
      case Z.CITY:
        if (dy) st.city = Math.max(0, Math.min(cityRows() - 1, st.city + dy));
        break;
      case Z.KEY:
        if (dy) st.key = Math.max(0, Math.min(keyRows() - 1, st.key + dy));
        break;
      case Z.WALL:
        if (dy) { st.wall = Math.max(0, Math.min((window.WALLPAPERS || []).length - 1, st.wall + dy)); previewWallpaper(); }
        break;
      case Z.LEAVE:
        if (dy) st.leave = Math.max(0, Math.min(1, st.leave + dy));
        break;
    }
    updateFocus();
  }

  function back() {
    if (st.zone === Z.EDIT) {
      setClass($('shelfedit'), 'open', false);
      openSettings();
      // Back lands on the row that opened the editor, whatever follows it.
      for (var i = 0; i < rowsNow.length; i++) if (editKind === 'inputs' ? rowsNow[i].inputs : rowsNow[i].shelf) st.row = i;
      updateFocus();
      return;
    }
    if (st.zone === Z.LANG) { closeLanguages(false); return; }
    if (st.zone === Z.CITY) { closeCities(false); return; }
    if (st.zone === Z.KEY) { if (keyAsking) askRemoveKey(false); else closeKey(); return; }
    if (st.zone === Z.ABOUT) { closeAbout(); return; }
    if (st.zone === Z.RACEINFO) { closeRaceInfo(); return; }
    if (st.zone === Z.WALL) { cancelWallpaper(false); return; }
    if (sheetOpen()) { closeSheets(); return; }
    if (inDrawer()) { closeDrawer(); return; }
    if (st.zone !== Z.SHELF && shelf.length) { st.zone = Z.SHELF; updateFocus(); return; }
    if (TV.hasHome()) { openLeave(); return; }
    TV.back();
  }

  /** The pointer focuses what it's over (the Magic Remote, or a mouse when previewing). */
  function hover(node, zone, index) {
    node.onmouseover = function () {
      if (saverOn || (sheetOpen() !== (zone === Z.APPS || zone === Z.SETTINGS || zone === Z.EDIT || zone === Z.LANG || zone === Z.CITY || zone === Z.KEY || zone === Z.ABOUT || zone === Z.LEAVE || zone === Z.WALL))) return;
      if ((zone === Z.DRAWER || zone === Z.RACES) && !inDrawer()) return;
      if (zone !== Z.DRAWER && zone !== Z.RACES && inDrawer() && zone !== Z.SHELF) return;
      if (zone === Z.TOP && index < topMin()) return;   // the tabs are hidden without the picks
      if (zone === Z.SHELF && inDrawer()) closeDrawer();
      st.zone = zone;
      if (zone === Z.TOP) { st.top = index; if (index < 3) selectTab(index); }
      else if (zone === Z.CARDS) st.card = index;
      else if (zone === Z.SHELF) st.shelf = index;
      else if (zone === Z.RACES) st.races = index;
      else if (zone === Z.DRAWER) st.drawer = index;
      else if (zone === Z.APPS) st.grid = index;
      else if (zone === Z.SETTINGS) { if (st.row !== index) { st.row = index; traktStays(); } }
      else if (zone === Z.EDIT) st.edit = index;
      else if (zone === Z.LANG) st.lang = index;
      else if (zone === Z.CITY) st.city = index;
      else if (zone === Z.KEY) st.key = index;
      else if (zone === Z.LEAVE) st.leave = index;
      else if (zone === Z.WALL) { st.wall = index; previewWallpaper(); }
      updateFocus();
    };
    node.onclick = function () { node.onmouseover(); activate(); };
  }

  // MARK: - Toast

  var toastTimer = 0;
  function toast(text) {
    var t = $('toast');
    t.textContent = text;
    setClass(t, 'on', true);
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { setClass(t, 'on', false); }, 6000);
  }

  // MARK: - Night, clock, screensaver

  var lastNight = null;

  function checkNight() {
    var bg = Prefs.background(), theme = Prefs.theme(), w = bg === 'photo' ? wallpaper() : null;
    // Dark/Light background wins, then an explicit Theme, then the wallpaper's own brightness, then the clock.
    var night = bg === 'dark' ? true : bg === 'light' ? false
      : theme === 'dark' ? true : theme === 'light' ? false
      : w ? w.tone === 'dark' : Data.isNight(Date.now());
    setClass(body, 'night', night);
    if (night === lastNight) return;
    lastNight = night;
    document.documentElement.style.background = night ? '#0B0B0D' : '';
    try { localStorage.setItem('fmtv.night', night ? 'true' : 'false'); } catch (e) {}   // for index.html, next start
  }

  var saverOn = false, idleAt = Date.now(), saverIndex = 0, saverTimer = 0, saverPick = null, SAVER_AFTER = 5 * 60000;

  /** "photos" (the picks' photos, as it always was) or "clock": what the screen shows when nobody touches it. */
  function saverMode() { return Prefs.saver(); }

  /** Dim, as the person picked it: off, low, medium, high, or automatic (medium from 22:00 to 07:00). */
  function dimName() {
    var v = Prefs.dim();
    return v === 'low' ? tr('dim|Low') : v === 'medium' ? tr('dim|Medium') : v === 'high' ? tr('dim|High')
      : v === 'auto' ? tr('Automatic') : tr('Off');
  }

  function dimLevel() {
    var v = Prefs.dim();
    if (v === 'auto') { var h = new Date().getHours(); return h >= 22 || h < 7 ? 2 : 0; }
    return v === 'low' ? 1 : v === 'medium' ? 2 : v === 'high' ? 3 : 0;
  }

  /** The panel's brightness is a private API: this is a black layer over the picture instead. */
  function applyDim() {
    var level = dimLevel();
    $('dim').className = 'layer' + (level ? ' d' + level : '');
  }

  /** The screensaver's photos: the picks with an app on the TV, or the wallpapers when there are no picks. */
  function saverPhotos() {
    var out = Data.immichPhotos(), picks = Data.showcase(), i;   // your own photos from Immich, when it's set up
    if (out.length) {
      for (i = 0; i < out.length; i++) out[i].own = true;
      return out;
    }
    for (i = 0; i < picks.length; i++) {
      if (picks[i].backdrop && Data.usable(picks[i].app)) out.push({src: Data.image(picks[i].backdrop, 'original'), title: picks[i].title, app: picks[i].app});
    }
    if (out.length) return out;
    // With the picks off (or no TMDB key), the wallpapers: from the chosen one, then the rest of the gallery.
    var walls = window.WALLPAPERS || [], at = 0;
    for (i = 0; i < walls.length; i++) if (walls[i].id === Prefs.wallpaper()) at = i;
    for (i = 0; i < walls.length; i++) {
      var w = walls[(at + i) % walls.length];
      out.push({src: w.file, title: w.name});
    }
    return out;
  }

  /** Whether a w x h photo fills the 16:9 screen (cropped, with the slow zoom) rather than showing whole: as on Android, it may lose 30% at most. */
  function saverFills(w, h) {
    if (!(w > 0 && h > 0)) return true;
    var photo = w / h, screen = 16 / 9;
    return (photo < screen ? 1 - photo / screen : 1 - screen / photo) <= 0.30;
  }

  function showSaver() {
    var photos = saverPhotos();
    saverOn = true;
    saverPick = null;
    var s = $('saver');
    s.innerHTML = '';
    var a = el('div', 'photo', s), b = el('div', 'photo', s);
    el('div', 'shade', s);
    var clock = el('div', 'clock', s);
    el('div', 'time', clock);
    el('div', 'date', clock);
    el('div', 'title', clock);
    var hint = el('div', 'hint', clock);
    var front = a, run = 0;
    function next() {
      if (!saverOn) return;
      var p = photos.length ? photos[saverIndex++ % photos.length] : null;
      var back = front === a ? b : a, mine = ++run;
      if (p) {
        back.style.backgroundImage = 'url(' + p.src + ')';
        back.style.webkitTransform = back.style.transform = 'scale(1.0)';
        clock.children[2].textContent = I18N.name(p.title);
        saverPick = p;
        // With Watch from the screensaver on, OK opens this title's app (any other key only closes).
        var target = Prefs.saverWatch() ? pickTarget(p) : null;
        hint.textContent = target ? trf('Press OK to watch on {app} · any other button to close', {app: I18N.name(target.app.title)}) : '';
        var reveal = function (whole) {
          if (!saverOn || mine !== run) return;
          setClass(back, 'whole', whole);
          setTimeout(function () {
            setClass(back, 'on', true);
            setClass(front, 'on', false);
            // Your portraits and panoramas stay still and whole, on black; the rest fill the screen with a slow zoom.
            if (!whole) back.style.webkitTransform = back.style.transform = 'scale(1.08) translateX(-1.5%)';
            front = back;
          }, 60);
        };
        if (p.own) {
          var img = new Image();
          img.onload = function () { reveal(!saverFills(img.naturalWidth, img.naturalHeight)); };
          img.onerror = function () { reveal(false); };
          img.src = p.src;
        } else reveal(false);
      }
      tickSaverClock(clock);
      saverTimer = setTimeout(next, 12000);
    }
    setClass(s, 'on', true);
    next();
  }

  function tickSaverClock(clock) {
    var d = new Date();
    clock.firstChild.textContent = formatDate('format|h:mm', d.getTime());
    clock.children[1].textContent = formatDate('format|EEEE, MMMM d', d.getTime());
  }

  function hideSaver() {
    saverOn = false;
    clearTimeout(saverTimer);
    setClass($('saver'), 'on', false);
  }

  // MARK: - The clock screensaver: a clock, the date and the weather, drifting slowly for OLED panels

  var ambientOn = false, ambientTimer = 0;

  function showAmbient() {
    if (ambientOn) return;
    var a = $('ambient');
    a.innerHTML = '';
    var shift = el('div', 'shift', a);
    el('div', 'clock', shift);
    el('div', 'date', shift);
    var side = el('div', 'side', shift);
    el('div', 'temp', side);
    el('div', 'cond', side);
    ambientOn = true;
    setClass(a, 'on', true);
    ambientTimer = setInterval(tickAmbient, 30000);
    tickAmbient();
  }

  function tickAmbient() {
    if (!ambientOn) return;
    var a = $('ambient'), d = new Date(), w = Prefs.weather() ? Data.weather : null;
    a.querySelector('.clock').textContent = formatDate('format|h:mm', d.getTime());
    a.querySelector('.date').textContent = formatDate('format|EEEE, MMMM d', d.getTime());
    // The forecast as it is now (a new one comes every 30 minutes), and only with the weather card on, as on Android.
    a.querySelector('.temp').textContent = w ? Data.degrees(w.temp) : '';
    a.querySelector('.cond').textContent = w ? Data.condition(w.code, w.isDay) : '';
    // A clock that never moves burns into an OLED: the drift of Android's clock without photos (40 × 26 px, 10 minutes).
    var phase = 2 * Math.PI * (d.getTime() / 1000 % 600) / 600, shift = a.querySelector('.shift');
    shift.style.webkitTransform = shift.style.transform =
      'translate(' + Math.round(40 * Math.sin(phase)) + 'px,' + Math.round(26 * Math.sin(2 * phase + 0.7)) + 'px)';
  }

  function hideAmbient() {
    ambientOn = false;
    clearInterval(ambientTimer);
    setClass($('ambient'), 'on', false);
  }

  function poke(ok) {
    idleAt = Date.now();
    if (ambientOn) { hideAmbient(); return true; }
    if (!saverOn) return false;
    var target = ok && Prefs.saverWatch() ? pickTarget(saverPick) : null, watched = saverPick;
    hideSaver();
    openTarget(watched, target);
    return true;
  }

  // MARK: - Keys

  var held = {};   // OK and Back act once per press: a held key doesn't launch, or close, again
  document.addEventListener('keyup', function (e) { held[e.keyCode] = false; });
  // Launching an app swallows the key's release: forget the held keys when the app is left or comes back.
  function letGo() { held = {}; }
  document.addEventListener('visibilitychange', letGo);
  window.addEventListener('focus', letGo);
  window.addEventListener('blur', letGo);
  document.addEventListener('keydown', function (e) {
    var k = e.keyCode;
    if (k === TV.keys.ok || k === TV.keys.back || k === 27 || k === 8) {
      if (e.repeat || held[k]) { e.preventDefault(); return; }
      held[k] = true;
    }
    if (poke(k === TV.keys.ok)) { e.preventDefault(); return; }   // the first press only wakes the screen (or OK watches)
    if (typing(k)) return;
    if (k === TV.keys.left) move(-1, 0);
    else if (k === TV.keys.right) move(1, 0);
    else if (k === TV.keys.up) move(0, -1);
    else if (k === TV.keys.down) move(0, 1);
    else if (k === TV.keys.ok) activate();
    else if (k === TV.keys.back || k === 27 || k === 8) back();
    else return;
    e.preventDefault();
  });
  document.addEventListener('mousemove', function () { poke(); });

  /**
   * In a text field, the keys type (← → move in the text, Delete erases). OK or the keyboard's Done searches (or saves); Back,
   * its Cancel or ↑ ↓ leave the field. Samsung's keyboard sends Done as 65376 and Cancel as 65385. True: handled here.
   */
  function typing(k) {
    var sheet = st.zone === Z.CITY ? 'citypick' : st.zone === Z.KEY ? 'keypick' : '';
    if (!sheet || !typingIn(sheet)) return false;
    if (k === TV.keys.ok || k === 65376) { if (st.zone === Z.CITY) searchCity(); else saveKey(); }
    else if (k === TV.keys.back || k === 27 || k === 65385) { closeField(sheet); updateFocus(); }
    else if (k === TV.keys.up || k === TV.keys.down) { closeField(sheet); move(0, k === TV.keys.up ? -1 : 1); }
    return true;   // anything else types into the field
  }

  // MARK: - Start

  function renderAll() {
    applyLook();
    renderTop();
    renderQuotes();
    cards = [];
    renderCards();
    renderShelf();
    renderDrawer();
    renderClock();
    renderStatus();
    checkNight();
    if (st.zone === Z.SETTINGS) renderSettings();
    updateFocus();
  }

  /** hide_apps in config.properties: left out of the shelf, All Apps and the picks, by id or name (part of it). */
  var HIDE = (CONFIG.hideApps || []).map(function (s) { return s.toLowerCase(); });
  function hidden(app) {
    var id = (app.id || '').toLowerCase(), title = (app.title || '').toLowerCase();
    for (var i = 0; i < HIDE.length; i++) if (id.indexOf(HIDE[i]) >= 0 || title.indexOf(HIDE[i]) >= 0) return true;
    return false;
  }

  function loadApps(done) {
    TV.returnHome(Prefs.homeReturns());
    TV.apps(function (list) {
      apps = list.filter(function (a) { return !hidden(a); });
      pickShelf();
      Data.setApps(shelf);
      TV.inputs(function (list2) {
        inputs = list2;
        if (done) done();
      });
    });
  }

  /** Back to the home screen (the app was opened again): the shelf, everything closed, the first tab at its first pick. */
  function reset() {
    hideSaver();
    hideAmbient();
    closeSheets();
    st.zone = Z.SHELF;
    st.shelf = 0;
    st.card = 0;
    selectTab(0);
    updateFocus();
    restInDrawer();   // drawer_first: out again at once, not only after the TV lists its apps
  }

  Data.onChange(function () {
    if (st.zone === Z.SETTINGS) renderSettings();   // the Trakt code, the Immich albums
    renderQuotes();
    renderCards();
    renderRaces();
    renderPanels();
    if (st.zone === Z.SETTINGS) syncSettingsRows();
    checkNight();
  });

  /** drawer_first: the home screen rests with the drawer open (the keys, the weather, and the season at the bottom). */
  function restInDrawer() {
    if (!CONFIG.drawerFirst || !drawerItems.length || st.zone !== Z.SHELF) return;
    // On the keys, as before: the season below arrives when the fetch does, and ↓ reaches it then.
    st.zone = Z.DRAWER;
    st.drawer = 0;
    updateFocus();
  }

  /**
   * Samsung, behind another app: a build with samsung_home_button keeps the page running there (the others are paused
   * by the TV), and nothing is fetched or drawn for a screen nobody sees; coming back catches up (visibilitychange).
   */
  function resting() { return TV.name === 'tizen' && document.hidden; }

  function reopened() {
    // LG: with handlesRelaunch the app has to come to the front itself, or opening it again while it runs shows nothing.
    if (window.PalmSystem && window.PalmSystem.activate) window.PalmSystem.activate();
    reset();
    loadApps(function () { renderShelf(); renderDrawer(); restInDrawer(); Data.refresh(); });
  }

  // Trakt: each step of a sign-in shows in its row, and how it ended in a toast; signing in or out brings the picks again.
  Trakt.onChange(function () {
    Data.traktChanged();
    var said = Trakt.message();
    if (said && said !== traktSaid) toast(said);
    traktSaid = said;
    if (st.zone === Z.SETTINGS) renderSettings();
  });

  window.addEventListener('resize', fit);
  document.addEventListener('webOSRelaunch', reopened);   // LG: opened again while running
  window.addEventListener('appcontrol', reopened);        // Samsung: the same
  document.addEventListener('visibilitychange', function () {
    // Going behind another app or coming back, the screensaver goes: coming back (Back from Netflix, say, which is no
    // relaunch) shows the home screen, never a screensaver that started while the app was out of sight.
    hideSaver();
    hideAmbient();
    if (document.hidden) return;
    idleAt = Date.now();
    TV.noteChannel();   // back from the viewer: the antenna channel it played, for Live TV
    if (TV.name === 'tizen') { renderClock(); checkNight(); applyDim(); }   // what resting() left as it was
    loadApps(function () { renderShelf(); renderDrawer(); updateFocus(); Data.refresh(); });
  });

  I18N.set(Prefs.language());
  direction();
  I18N.setClock(Prefs.clockFormat());
  applyLook();    // the wallpaper and the look before the TV's app list comes back
  checkNight();   // now, from the last forecast: not after the TV lists its apps, with the day look until then
  // LG's screensaver waits only when ours will show: not under a sheet (ours waits there), and not without photos.
  TV.holdScreenSaver(function () { return !sheetOpen() && (saverMode() === 'clock' || saverPhotos().length > 0); });
  fit();
  renderTop();
  applyDim();
  tickClock();
  // Until Inter is in, the small clock has the fallback font's width: measured again then (and on every minute anyway).
  window.addEventListener('load', placeButtons);
  try { document.fonts.ready.then(placeButtons); } catch (e) {}
  updateStatus();
  if (Prefs.rotation() === 'open') stepWallpaper(1, true);   // Home just opened
  loadApps(function () {
    renderAll();
    restInDrawer();
    Data.refresh();
  });
  setInterval(function () {
    if (resting()) return;
    checkNight();
    checkRotation();
    Data.refresh();
    applyDim();   // automatic: medium from 22:00, off again at 07:00
    updateStatus();
    // Only on screen: behind another app nobody presses our keys, so idleAt grows old and the screensaver would start
    // there, turning photos every 12 s for nothing while Netflix or YouTube plays.
    if (!document.hidden && !saverOn && !ambientOn && !sheetOpen() && Date.now() - idleAt > SAVER_AFTER) {
      if (saverMode() === 'clock') showAmbient(); else showSaver();
    }
    if (saverOn) tickSaverClock($('saver').querySelector('.clock'));
    if (ambientOn) tickAmbient();
  }, 30000);

  // For the browser preview and tests.
  window.FreeMyTV = {state: st, move: move, activate: activate, back: back, showSaver: showSaver, hideSaver: hideSaver, toast: toast,
    showAmbient: showAmbient, hideAmbient: hideAmbient, applyDim: applyDim};
})();
