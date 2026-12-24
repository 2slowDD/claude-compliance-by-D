// d-make-intro drawing kit: the house look, shared by every video. A scene never defines its own colours,
// fonts, easing or camera. World = 1920 x 1080 units; the last shot shows all of it. Text baseline = y.
//
// TIME     cue(line, 'word', nth=1)  line(n).start/.end  s(t, from, to, ease) -> 0..1   (lines count from 1)
// EASE     inOut (default) | out (arrivals) | pop (a ticket appearing)     HELP  mix(a, b, p)  clamp(x)
// SCENE    scene(shots, t => {...})   shot = { box:[x,y,w,h], pad:60, from, to } | { all:true, from, to }   (closest zoom 2.6)
// MAP      site(x, y, w, h, title)   panel(x, y, w, h, title, role, note, headerAlpha)   wire(P, progress, colour)   tag(label, cx, cy, colour)
// TRAVELS  ticket(label, cx, cy, scale, alpha)   pill(label, cx, cy, size, textColour, fill)   along(P, u) -> [x, y] on a wire
// LISTS    row(x, y, w, name, borderColour, label, labelColour)  39 high   bar(x, y, w, 0..1)   slot(x, y, w, h, label)  dashed, empty
// CONTROLS button(t, cx, cy, w, [idle, running, done], pressTime, doneTime)   check(x, y, 0..1)   toggle(x, y, 0..1)
// MARKS    tick(cx, cy, size, colour, progress)   miss(cx, cy, size)  grey: checked, does not apply   fade(alpha, () => {...})
// SCREENS  browser(t, x, y, w, h, label, loads, o)   phone(t, x, y, w, h, loads, o)   loads = [{ at, kind: 'home'|'list'|'shop', url }]
//          o = { broken, glow, scan } each 0..1   (broken / glow: the banner of the 'shop' page)
// TEXT     text(str, x, y, size, colour, weight, align)   mono(str, x, y, size, colour, align)   box(x, y, w, h, radius, fill, stroke, lineWidth)
// END      lockup(t, at, x, y, { brand, product, tagline })   takes about 520 x 160, x / y = left edge / middle of its first line
// RAW      g = the canvas context, for a shape the kit lacks (use C.* colours)
window.K = (() => {
  const W = 1920,
    H = 1080,
    cv = document.getElementById('c'),
    g = cv.getContext('2d');
  // One meaning per colour: green = what travels / passed, blue = in use, amber = in question, red = broken.
  const C = {
    bg0: '#143059',
    bg1: '#0B1A33',
    card: '#16335C',
    cardLo: '#112A4E',
    cardHi: '#1B3F70',
    chrome: '#0C1F3D',
    line: 'rgba(114,174,230,.38)',
    faint: 'rgba(114,174,230,.22)',
    ink: '#F1F6FB',
    sub: '#C9D8E8',
    mute: '#8FB2D6',
    blue: '#72AEE6',
    green: '#22C55E',
    amber: '#FFB12B',
    red: '#D63A3A',
    onGreen: '#07210F',
    onBlue: '#08213F',
    paper: '#EEF4FB',
  };
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)),
    mix = (a, b, p) => a + (b - a) * p;
  const inOut = p => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2),
    out = p => 1 - Math.pow(1 - p, 3);
  const pop = p => 1 + 2.2 * Math.pow(p - 1, 3) + 1.2 * Math.pow(p - 1, 2);
  /** progress 0..1 of t between a and b */
  const s = (t, a, b, ease = inOut) => ease(clamp((t - a) / (b - a)));
  let rec = null; // text boxes of one frame, for lint()

  // ---- narration cues (cues.js is written by `intro.py voice`)
  const norm = w => w.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
  const line = n => {
    const l = CUES.lines[n - 1];
    if (!l) throw Error(`cue: there is no line ${n}`);
    return l;
  };
  /** time at which `word` of line n (1-based) is spoken; nth picks a repeat */
  function cue(n, word, nth = 1) {
    const hit = line(n).words.filter(w => norm(w.w) === norm(word))[nth - 1];
    if (!hit)
      throw Error(
        `cue: "${word}" is not in line ${n}: ${line(n)
          .words.map(w => w.w)
          .join(' ')}`,
      );
    return hit.t;
  }

  // ---- primitives
  function fade(a, fn) {
    if (a <= 0.002) return;
    g.save();
    g.globalAlpha *= clamp(a);
    fn();
    g.restore();
  }
  function box(x, y, w, h, r, fill, stroke, lw = 1.5) {
    g.beginPath();
    g.roundRect(x, y, w, h, r);
    if (fill) {
      g.fillStyle = fill;
      g.fill();
    }
    if (stroke) {
      g.strokeStyle = stroke;
      g.lineWidth = lw;
      g.stroke();
    }
  }
  function note(str, x, y, w, h, size, mover = false) {
    if (!rec) return;
    const m = g.getTransform();
    rec.push({
      s: str,
      mover,
      a: g.globalAlpha,
      px: size * m.a,
      x0: x * m.a + m.e,
      y0: y * m.d + m.f,
      x1: (x + w) * m.a + m.e,
      y1: (y + h) * m.d + m.f,
    });
  }
  function text(str, x, y, size, col = C.ink, wt = 500, al = 'left', font = 'Inter') {
    g.font = `${wt} ${size}px ${font}`;
    g.fillStyle = col;
    g.textAlign = al;
    g.textBaseline = 'alphabetic';
    g.fillText(str, x, y);
    if (rec) {
      const w = g.measureText(str).width;
      note(str, x - (al === 'right' ? w : al === 'center' ? w / 2 : 0), y - size * 0.74, w, size * 0.92, size);
    }
  }
  const mono = (str, x, y, size, col = C.mute, al = 'left', wt = 500) => text(str, x, y, size, col, wt, al, 'JBM');
  function pill(str, cx, cy, size = 19, fg = C.sub, bg = '#0F2546', border) {
    g.font = `600 ${size}px Inter`;
    const w = g.measureText(str).width + size * 1.2,
      h = size * 1.75;
    box(cx - w / 2, cy - h / 2, w, h, h / 2, bg, border, 1.2);
    const keep = rec;
    rec = null;
    text(str, cx, cy + size * 0.36, size, fg, 600, 'center');
    rec = keep;
    note(str, cx - w / 2, cy - h / 2, w, h, size);
  }
  /** label pill on a wire */
  const tag = (str, cx, cy, col = C.blue) => pill(str, cx, cy, 19, C.sub, '#0F2546', col);
  function tick(cx, cy, size, col = C.green, p = 1) {
    if (p <= 0) return;
    const P = [
        [-0.5, 0.02],
        [-0.14, 0.38],
        [0.52, -0.36],
      ].map(q => [cx + q[0] * size, cy + q[1] * size]),
      a = clamp(p / 0.4),
      b = clamp((p - 0.4) / 0.6);
    g.save();
    g.strokeStyle = col;
    g.lineWidth = size * 0.2;
    g.lineCap = g.lineJoin = 'round';
    g.beginPath();
    g.moveTo(...P[0]);
    g.lineTo(mix(P[0][0], P[1][0], a), mix(P[0][1], P[1][1], a));
    if (b > 0) g.lineTo(mix(P[1][0], P[2][0], b), mix(P[1][1], P[2][1], b));
    g.stroke();
    g.restore();
  }
  /** grey cross: checked and does not apply; nothing is wrong */
  function miss(cx, cy, size, col = C.mute) {
    const a = size * 0.36;
    g.save();
    g.strokeStyle = col;
    g.lineWidth = size * 0.2;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(cx - a, cy - a);
    g.lineTo(cx + a, cy + a);
    g.moveTo(cx + a, cy - a);
    g.lineTo(cx - a, cy + a);
    g.stroke();
    g.restore();
  }
  function cross(cx, cy, size, col = C.green) {
    const a = size * 0.17,
      b = size * 0.5;
    g.fillStyle = col;
    g.beginPath();
    g.roundRect(cx - a, cy - b, 2 * a, 2 * b, size * 0.05);
    g.roundRect(cx - b, cy - a, 2 * b, 2 * a, size * 0.05);
    g.fill();
  }

  // ---- wires: P = 4 bezier points. along() moves things on the same curve
  const along = (P, u) => {
    const v = 1 - u,
      k = [v * v * v, 3 * v * v * u, 3 * v * u * u, u * u * u];
    return [0, 1].map(i => k.reduce((n, q, j) => n + q * P[j][i], 0));
  };
  function wire(P, p = 1, col = C.faint, lw = 3) {
    if (p <= 0) return;
    g.save();
    g.strokeStyle = col;
    g.lineWidth = lw;
    g.lineCap = 'round';
    g.beginPath();
    for (let i = 0; i <= 60; i++) {
      const q = along(P, (p * i) / 60);
      i ? g.lineTo(...q) : g.moveTo(...q);
    }
    g.stroke();
    g.restore();
  }

  // ---- parts of the map
  /** a component: title, what it is called in the code, optional role on the right; alpha fades the header only */
  function panel(x, y, w, h, title, sub, role, alpha = 1) {
    box(x, y, w, h, 16, C.card, C.line, 1.6);
    fade(alpha, () => {
      text(title, x + 26, y + 45, 28, C.ink, 650);
      if (sub) mono(sub, x + 26, y + 74, 19, C.blue);
      if (role) text(role, x + w - 26, y + 44, 18.5, C.sub, 450, 'right');
    });
  }
  /** the place several components live in */
  function site(x, y, w, h, title) {
    box(x, y, w, h, 24, 'rgba(255,255,255,.035)', 'rgba(201,216,232,.26)', 1.6);
    text(title, x + 30, y + 44, 22, C.sub, 500);
  }
  function check(x, y, on) {
    box(x, y, 21, 21, 5, on > 0.02 ? `rgba(34,197,94,${on})` : null, on > 0.5 ? C.green : C.mute, 1.6);
    tick(x + 10.5, y + 10.5, 12, C.bg1, on);
  }
  /** on/off switch, 46 x 24 */
  function toggle(x, y, on) {
    box(x, y, 46, 24, 12, on > 0.5 ? C.blue : '#3A567F');
    g.beginPath();
    g.arc(x + 12 + 22 * on, y + 12, 8.5, 0, 7);
    g.fillStyle = '#FFFFFF';
    g.fill();
  }
  /** dashed empty place: something was here, or belongs here */
  function slot(x, y, w, h, label) {
    g.save();
    g.setLineDash([7, 6]);
    box(x, y, w, h, 8, null, C.mute, 1.6);
    g.restore();
    if (label) mono(label, x + 14, y + h / 2 + 6.5, 18, C.mute);
  }
  /** button: labels for idle / running / done; press = time of the click, done = time it finishes */
  function button(t, cx, cy, w, labels, press, done) {
    const pr = s(t, press - 0.12, press, out) - s(t, press, press + 0.2, out),
      run = t > press,
      fin = t > done;
    g.save();
    g.translate(cx, cy);
    g.scale(1 - 0.07 * pr, 1 - 0.07 * pr);
    box(-w / 2, -20, w, 40, 8, fin ? 'rgba(34,197,94,.16)' : run ? '#24497C' : C.green, fin ? C.green : null);
    text(labels[fin ? 2 : run ? 1 : 0], 0, 7, 19, fin ? C.green : run ? C.ink : C.onGreen, 650, 'center');
    g.restore();
    const r = clamp((t - press) / 0.5);
    if (r > 0 && r < 1)
      fade(1 - r, () => box(cx - w / 2 - r * 14, cy - 20 - r * 14, w + r * 28, 40 + r * 28, 8 + r * 14, null, C.green, 3));
  }
  /** the green ticket: the thing the camera follows */
  function ticket(str, cx, cy, scale = 1, alpha = 1, hole = C.card) {
    fade(alpha, () => {
      g.font = '700 20px Inter';
      const w = g.measureText(str).width / 2 + 32,
        P = Math.PI / 2;
      g.translate(cx, cy);
      g.scale(scale, scale);
      note(str, -w, -24, 2 * w, 48, 20, true);
      g.fillStyle = C.green;
      g.beginPath();
      g.moveTo(8 - w, -24);
      g.lineTo(w - 8, -24);
      g.arcTo(w, -24, w, -16, 8);
      g.lineTo(w, -8);
      g.arc(w, 0, 8, -P, P, true);
      g.lineTo(w, 16);
      g.arcTo(w, 24, w - 8, 24, 8);
      g.lineTo(8 - w, 24);
      g.arcTo(-w, 24, -w, 16, 8);
      g.lineTo(-w, 8);
      g.arc(-w, 0, 8, P, -P, true);
      g.lineTo(-w, -16);
      g.arcTo(-w, -24, 8 - w, -24, 8);
      g.fill();
      text(str, 0, 7, 20, C.onGreen, 700, 'center');
    });
  }
  /** list row; mark = border colour */
  const row = (x, y, w, name, mark, tagText, tagCol) => {
    box(x, y, w, 39, 8, C.cardLo, mark || 'rgba(114,174,230,.25)', mark ? 2 : 1.2);
    mono(name, x + 14, y + 26, 18, C.ink);
    if (tagText) text(tagText, x + w - 14, y + 26, 18, tagCol || mark, 650, 'right');
  };
  const bar = (x, y, w, p) => {
    box(x, y, w, 9, 4.5, 'rgba(114,174,230,.18)');
    if (p > 0.02) box(x, y, w * p, 9, 4.5, C.blue);
  };

  // ---- web page wireframes: kind 'home' | 'list' | 'shop'; o = {narrow, broken 0..1, glow 0..1, scan 0..1}
  function page(kind, x, y, w, h, o = {}) {
    const m = w * 0.05,
      n = o.narrow,
      nh = h * 0.1,
      T = nh + h * 0.05,
      r = (a, b, c, d, f, q = 3) => box(x + a, y + b, Math.max(0, c), Math.max(0, d), q, f);
    g.save();
    g.beginPath();
    g.rect(x, y, w, h);
    g.clip();
    g.fillStyle = C.paper;
    g.fillRect(x, y, w, h);
    r(0, 0, w, nh, '#FFFFFF', 0);
    r(m, nh * 0.32, w * 0.16, nh * 0.36, '#10294D');
    for (let i = 0; i < 3; i++) r(w - m - w * 0.1 * (3 - i), nh * 0.38, w * 0.07, nh * 0.26, '#B4C6DB');
    if (kind === 'home') {
      r(m, T, w * (n ? 0.9 : 0.42), h * 0.07, '#10294D');
      r(m, T + h * 0.1, w * (n ? 0.75 : 0.36), h * 0.035, '#B4C6DB');
      r(m, T + h * 0.155, w * (n ? 0.6 : 0.3), h * 0.035, '#B4C6DB');
      r(m, T + h * 0.23, w * (n ? 0.4 : 0.16), h * 0.08, C.green);
      if (!n) r(w * 0.53, T, w * 0.42, h * 0.33, '#C6DAF0', 5);
      for (let i = 0; i < 3; i++)
        n
          ? r(m, T + h * (0.36 + i * 0.17), w * 0.9, h * 0.14, '#D7E3F1', 4)
          : r(m + i * w * 0.31, T + h * 0.42, w * 0.28, h * 0.34, '#D7E3F1', 4);
    } else if (kind === 'list') {
      for (let i = 0; i < 4; i++) {
        const yy = T + i * h * 0.2;
        r(m, yy, w * (n ? 0.28 : 0.2), h * 0.15, '#C6DAF0', 4);
        r(m + w * (n ? 0.33 : 0.24), yy + h * 0.01, w * (n ? 0.55 : 0.4), h * 0.04, '#10294D');
        r(m + w * (n ? 0.33 : 0.24), yy + h * 0.07, w * (n ? 0.5 : 0.36), h * 0.03, '#B4C6DB');
      }
      if (!n) r(w * 0.74, T, w * 0.21, h * 0.62, '#D7E3F1', 4);
    } else {
      const b = o.broken || 0,
        hh = h * 0.34;
      fade(1 - b, () => {
        const q = g.createLinearGradient(x + m, 0, x + w - m, 0);
        q.addColorStop(0, '#2E6FB7');
        q.addColorStop(1, C.blue);
        r(m, T, w - 2 * m, hh, q, 5);
        r(m + w * 0.12, T + hh * 0.28, w * 0.34, hh * 0.16, '#FFFFFF');
        r(m + w * 0.12, T + hh * 0.54, w * 0.22, hh * 0.1, 'rgba(255,255,255,.7)');
        g.strokeStyle = '#fff';
        g.lineWidth = w * 0.008 + 1;
        g.lineCap = g.lineJoin = 'round';
        for (const d of [-1, 1]) {
          const cx = x + w / 2 + d * (w / 2 - m - w * 0.045),
            cy = y + T + hh / 2,
            a = hh * 0.1;
          g.beginPath();
          g.moveTo(cx - d * a * 0.5, cy - a);
          g.lineTo(cx + d * a * 0.5, cy);
          g.lineTo(cx - d * a * 0.5, cy + a);
          g.stroke();
        }
      });
      fade(b, () => {
        g.setLineDash([7, 6]);
        box(x + m + 1, y + T + 1, w - 2 * m - 2, hh - 2, 5, 'rgba(255,107,107,.13)', '#E23D3D', 2.2);
      });
      const top = T + hh + h * 0.06;
      for (let i = 0; i < (n ? 2 : 4); i++) {
        const cw = n ? 0.43 : 0.205,
          gx = n ? 0.47 : 0.232;
        r(m + i * w * gx, top, w * cw, h * 0.24, '#D7E3F1', 4);
        r(m + i * w * gx, top + h * 0.27, w * cw * 0.8, h * 0.03, '#10294D');
        r(m + i * w * gx, top + h * 0.33, w * cw * 0.5, h * 0.03, C.green);
      }
      fade(o.glow || 0, () => box(x + m - 2, y + T - 2, w - 2 * m + 4, hh + 4, 7, null, C.blue, 4));
    }
    if (o.scan > 0 && o.scan < 1) {
      const yy = y + o.scan * h,
        q = g.createLinearGradient(0, yy - h * 0.22, 0, yy);
      q.addColorStop(0, 'rgba(34,197,94,0)');
      q.addColorStop(1, 'rgba(34,197,94,.30)');
      g.fillStyle = q;
      g.fillRect(x, yy - h * 0.22, w, h * 0.22);
      g.fillStyle = C.green;
      g.fillRect(x, yy - 1.5, w, 3);
    }
    g.restore();
  }
  /** browser window / phone; loads = [{at, kind, url}], pages slide in at their time; o goes to page() */
  function screen(t, x, y, w, h, r, loads, o) {
    let i = -1;
    loads.forEach((l, j) => {
      if (t >= l.at) i = j;
    });
    box(x, y, w, h, r, '#132D52');
    if (i < 0) return;
    const k = s(t, loads[i].at, loads[i].at + 0.22, out);
    g.save();
    g.beginPath();
    g.roundRect(x, y, w, h, r);
    g.clip();
    if (i > 0 && k < 1) page(loads[i - 1].kind, x, y - k * h, w, h, { narrow: o.narrow });
    page(loads[i].kind, x, y + (1 - k) * h, w, h, o);
    g.restore();
  }
  function browser(t, x, y, w, h, name, loads, o = {}) {
    box(x, y, w, h, 11, C.chrome, 'rgba(201,216,232,.4)', 1.6);
    for (let i = 0; i < 3; i++) {
      g.beginPath();
      g.arc(x + 18 + i * 15, y + 18, 4.3, 0, 7);
      g.fillStyle = 'rgba(201,216,232,.45)';
      g.fill();
    }
    const cur = loads.filter(l => t >= l.at).pop();
    box(x + 70, y + 7, w * 0.516, 22, 11, 'rgba(114,174,230,.16)');
    if (cur) mono(cur.url, x + 82, y + 23, 13.5, C.sub);
    text(name, x + w - 14, y + 24, 15.5, C.blue, 650, 'right');
    screen(t, x + 1, y + 37, w - 2, h - 38, [0, 0, 10, 10], loads, o);
  }
  function phone(t, x, y, w, h, loads, o = {}) {
    box(x, y, w, h, 16, C.chrome, C.sub, 2.2);
    screen(t, x + 6, y + 8, w - 12, h - 16, 11, loads, { ...o, narrow: true });
  }

  /** closing lockup. brand (with the cross) only for products of that brand; otherwise product + tagline */
  function lockup(t, at, x, y, { brand, product, tagline }) {
    fade(s(t, at, at + 0.55), () => {
      let yy = y;
      if (brand) {
        cross(x + 23, y, 42);
        text(brand, x + 57, y + 13, 38, C.green, 600);
        yy = y + 63;
      }
      text(product, x, yy, 38, C.ink, 500);
      text(tagline, x, yy + 41, 23, C.sub, 450);
    });
  }

  // ---- camera: shots = [{box:[x,y,w,h], pad}] ; every shot after the first has from / to; {all:true} = whole map
  let shots = [],
    draw = () => {};
  const pose = q => {
    if (q.all) return [W / 2, H / 2, 1];
    const [x, y, w, h] = q.box,
      p = q.pad ?? 60;
    return [x + w / 2, y + h / 2, Math.min(W / (w + 2 * p), H / (h + 2 * p), 2.6)];
  };
  function cam(t) {
    let c = pose(shots[0]);
    for (let i = 1; i < shots.length; i++) {
      const p = s(t, shots[i].from, shots[i].to);
      if (p <= 0) break;
      const a = pose(shots[i - 1]),
        b = pose(shots[i]);
      c = [mix(a[0], b[0], p), mix(a[1], b[1], p), Math.exp(mix(Math.log(a[2]), Math.log(b[2]), p))];
    }
    return c;
  }
  let grain;
  function backdrop() {
    const q = g.createRadialGradient(960, 480, 100, 960, 540, 1250);
    q.addColorStop(0, C.bg0);
    q.addColorStop(1, C.bg1);
    g.fillStyle = q;
    g.fillRect(0, 0, W, H);
    if (!grain) {
      const n = document.createElement('canvas');
      n.width = n.height = 256;
      const c = n.getContext('2d'),
        d = c.createImageData(256, 256);
      let v = 7;
      for (let i = 0; i < d.data.length; i += 4) {
        v = (v * 16807) % 2147483647;
        d.data[i] = d.data[i + 1] = d.data[i + 2] = v & 255;
        d.data[i + 3] = 6;
      }
      c.putImageData(d, 0, 0);
      grain = g.createPattern(n, 'repeat');
    }
    g.fillStyle = grain;
    g.fillRect(0, 0, W, H);
  } // grain stops the dark gradient from banding
  function paint(t) {
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalAlpha = 1;
    backdrop();
    const [x, y, z] = cam(t);
    g.setTransform(z, 0, 0, z, W / 2 - x * z, H / 2 - y * z);
    g.textRendering = 'geometricPrecision';
    draw(t);
  }
  const scene = (sh, fn) => {
    shots = sh;
    draw = fn;
  };

  // ---- hooks for intro.py
  const still = t => {
    const a = cam(Math.max(0, t - 0.1)),
      b = cam(t + 0.1);
    return a.every((v, i) => Math.abs(v - b[i]) < 1e-3);
  };
  /** camera at rest: text cut by the frame edge, covered by other text, or too small on the closing map. Always: the ticket out of frame */
  function lint() {
    const seen = {},
      step = 0.1,
      end = CUES.duration;
    for (let t = 0; t < end; t += step) {
      rec = [];
      paint(t);
      const all = rec,
        hit = new Set();
      rec = null;
      for (const b of all)
        if (b.mover && b.a > 0.6 && (b.x0 < 0 || b.y0 < 0 || b.x1 > W || b.y1 > H))
          hit.add(`the ticket "${b.s}" is out of the frame`);
      const on = !still(t) ? [] : all.filter(b => !b.mover && b.a > 0.4 && b.x1 > 0 && b.x0 < W && b.y1 > 0 && b.y0 < H);
      for (const b of on)
        if (b.x0 < 2 || b.y0 < 2 || b.x1 > W - 2 || b.y1 > H - 2) hit.add(`cut off by the frame edge: "${b.s}"`);
        else if (t > end - 0.5 && b.px < 13) hit.add(`too small on the closing map (${b.px.toFixed(0)} px): "${b.s}"`);
      for (let i = 0; i < on.length; i++)
        for (let j = i + 1; j < on.length; j++) {
          const a = on[i],
            b = on[j],
            w = Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0),
            h = Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0);
          if (w > 0 && h > 0 && w * h > 0.12 * Math.min((a.x1 - a.x0) * (a.y1 - a.y0), (b.x1 - b.x0) * (b.y1 - b.y0)))
            hit.add(`overlap: "${a.s}" and "${b.s}"`);
        }
      for (const k of hit) (seen[k] ??= []).push(t);
    }
    return Object.entries(seen)
      .filter(([, v]) => v.length * step >= 0.3)
      .map(([k, v]) => `${v[0].toFixed(1)}-${v.at(-1).toFixed(1)} s  ${k}`);
  }
  /** every text drawn in any frame of the video, also faded or outside the picture: for the check on private names */
  function texts(fps) {
    const all = new Set(),
      frames = new Set(),
      P = CanvasRenderingContext2D.prototype,
      idle = ['fill', 'stroke', 'fillRect', 'strokeRect', 'fillText', 'strokeText', 'drawImage'], // nothing is painted, only read
      keep = idle.map(k => P[k]);
    let now = [],
      pictures = 0;
    idle.forEach(k => (P[k] = () => {}));
    P.fillText = P.strokeText = str => void now.push(String(str));
    P.drawImage = () => void pictures++;
    for (let i = 0; i < Math.round(CUES.duration * fps); i++) {
      now = [];
      paint(i / fps);
      now.forEach(x => all.add(x));
      frames.add(now.join(' '));
    }
    idle.forEach((k, i) => (P[k] = keep[i]));
    return { texts: [...all], frames: [...frames], pictures };
  }
  const ready = () =>
    Promise.all(['500 20px Inter', '650 20px Inter', '500 20px JBM'].map(f => document.fonts.load(f))).then(() => {
      paint(0);
      return true;
    });
  async function grab(t, q) {
    paint(t);
    const b = await new Promise(r => cv.toBlob(r, 'image/jpeg', q)),
      u = new Uint8Array(await b.arrayBuffer());
    let o = '';
    for (let i = 0; i < u.length; i += 32768) o += String.fromCharCode.apply(null, u.subarray(i, i + 32768));
    return btoa(o);
  }
  return {
    W,
    H,
    C,
    g,
    clamp,
    mix,
    s,
    inOut,
    out,
    pop,
    line,
    cue,
    fade,
    box,
    text,
    mono,
    pill,
    tag,
    tick,
    cross,
    along,
    wire,
    panel,
    site,
    check,
    toggle,
    slot,
    miss,
    button,
    ticket,
    row,
    bar,
    page,
    browser,
    phone,
    lockup,
    scene,
    _: { ready, grab, lint, texts, shots: () => shots.length, moves: () => shots.slice(1).map(q => [q.from, q.to]) },
  };
})();
