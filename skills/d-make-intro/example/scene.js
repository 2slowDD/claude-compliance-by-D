// Reference scene: the approved "Project 1" video. Copy its shape, not its content.
// One map, one travelling thing, five camera positions; every beat hangs on a spoken word.
const { C, s, mix, along, cue, line } = K;

// ---- beats, tied to the narration
const T = {
  press: cue(1, 'plugin') - 0.03,
  reserve: cue(2, 'reserves') + 0.14,
  reserved: cue(2, 'credits'),
  token: cue(2, 'issues') + 0.05,
  leave: cue(2, 'token') + 0.03,
  queue: cue(3, 'queues') + 0.03,
  open: cue(3, 'opens') - 0.17,
  look: cue(3, 'finds') - 0.64,
  css: cue(3, 'CSS'),
  js: cue(3, 'scripts') - 0.2,
  block: cue(4, 'blocks') - 0.03,
  keep: cue(4, 'keeps') - 0.05,
  whole: cue(4, 'page') - 0.34,
  safe: cue(4, 'needs') + 0.07,
  home: line(5).start - 0.13,
  land: cue(5, 'Code') - 0.04,
};

// ---- map
const PAGES = ['/', '/blog', '/shop', '/contact'];
const FILES = [
  ['theme.css', 0.72, T.css - 0.7],
  ['shop.css', 0.46, T.css - 0.35],
  ['forms.css', 0, T.css],
  ['cart.js', 0.58, T.css + 0.45],
  ['slider.js', 0, T.js],
  ['chat.js', 0, T.js + 0.35],
];
const rowY = i => 624 + i * 46;
const LOADS = [
  { at: T.open, kind: 'home', url: 'yoursite.com/' },
  { at: T.open + 0.5, kind: 'list', url: 'yoursite.com/blog' },
  { at: T.open + 1, kind: 'shop', url: 'yoursite.com/shop' },
];
const W1 = [
    [550, 300],
    [650, 300],
    [660, 270],
    [760, 270],
  ],
  W2 = [
    [550, 430],
    [660, 430],
    [650, 610],
    [760, 610],
  ],
  W3 = [
    [760, 745],
    [640, 745],
    [670, 505],
    [550, 505],
  ],
  W4 = [
    [1000, 480],
    [1000, 455],
    [1000, 425],
    [1000, 400],
  ],
  W5 = [
    [330, 550],
    [330, 563],
    [330, 577],
    [330, 590],
  ];

function wires(t) {
  for (const w of [W1, W2, W3, W4, W5]) K.wire(w);
  K.wire(W1, s(t, T.press + 0.33, T.press + 1.13), C.blue);
  K.wire(W2, s(t, T.leave + 0.5, T.leave + 1.05), C.green);
  K.wire(W3, s(t, T.home + 0.2, T.home + 0.8), C.green);
  K.wire(W5, s(t, T.home + 0.85, T.home + 1.05), C.green);
  K.wire(W4, s(t, T.home + 1.55, T.home + 1.95), C.blue);
  K.fade(s(t, T.home + 0.9, T.home + 1.4), () => {
    K.tag('credits', 655, 285);
    K.tag('job', 655, 520, C.green);
    K.tag('results', 655, 625, C.green);
  });
  K.fade(s(t, T.home + 1.6, T.home + 2), () => K.tag('job done', 1066, 440));
}

function plugin(t) {
  K.site(80, 150, 500, 780, 'Your WordPress site');
  K.panel(110, 220, 440, 330, 'AI Assets Scanner', 'WordPress plugin');
  PAGES.forEach((p, i) => {
    const y = 330 + i * 37;
    K.check(136, y - 15, s(t, 0.35 + i * 0.17, 0.6 + i * 0.17, K.out));
    K.mono(p, 172, y + 2, 18.5, C.ink);
  });
  K.button(t, 436, 510, 176, ['Start scan', 'Scanning…', 'Scan complete'], T.press, T.home + 0.88);
  K.panel(110, 590, 440, 300, 'Code Unloader', 'applies the rules');
  ['forms.css', 'chat.js'].forEach((f, i) => {
    const y = 690 + i * 58;
    K.box(136, y, 388, 46, 8, C.cardLo, 'rgba(114,174,230,.2)', 1.2);
    K.fade(s(t, T.land + i * 0.2, T.land + 0.35 + i * 0.2, K.out), () => {
      K.mono('/shop', 154, y + 30, 18.5);
      K.mono(f, 232, y + 30, 18.5, C.ink);
      K.text('unload', 508, y + 29.5, 18, C.green, 650, 'right');
    });
  });
  K.fade(s(t, T.land + 0.4, T.land + 0.75), () => K.text('Rules on, one-click undo', 136, 846, 18, C.sub, 450));
}

function saas(t) {
  const { g } = K;
  K.panel(760, 150, 480, 250, 'wpservice.pro', 'online service', 'Keys, credits, history');
  for (let i = 0; i < 10; i++) {
    const r = i > 5 ? s(t, T.reserve + (i - 6) * 0.11, T.reserve + 0.25 + (i - 6) * 0.11) : 0;
    g.beginPath();
    g.arc(797 + i * 31, 272, 10.5, 0, 7);
    g.fillStyle = `rgba(114,174,230,${1 - 0.85 * r})`;
    g.fill();
    g.strokeStyle = r > 0.5 ? C.green : C.blue;
    g.lineWidth = 2;
    g.stroke();
  }
  K.fade(s(t, T.reserved, T.reserved + 0.3), () => {
    g.strokeStyle = C.green;
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(973, 292);
    g.lineTo(973, 299);
    g.lineTo(1086, 299);
    g.lineTo(1086, 292);
    g.stroke();
    K.text('4 pages, 4 credits reserved', 1086, 324, 17.5, C.sub, 500, 'right');
  });
}

function worker(t) {
  const far = 1 - s(t, T.look - 0.05, T.look + 0.4) * (1 - s(t, T.home + 0.05, T.home + 0.7)); // header and queue step back in the close-up
  K.panel(760, 480, 1080, 450, 'Scan worker', 'headless browsers', 'Desktop and mobile', far);
  K.fade(far, () => {
    K.text('Queue', 790, 598, 18, C.sub, 550);
    for (let i = 0; i < 2; i++)
      K.fade(0.55, () => {
        K.box(790, 818 + i * 42, 150, 33, 7, C.cardLo, 'rgba(114,174,230,.3)', 1.2);
        K.box(804, 831 + i * 42, 64, 7, 3, 'rgba(143,178,214,.45)');
      });
    const q = s(t, T.queue, T.queue + 0.45, K.out),
      dy = (1 - q) * -22;
    K.fade(q, () => {
      K.box(790, 612 + dy, 150, 194, 9, C.cardHi, C.green, 2.2);
      K.text('Your job', 804, 639 + dy, 18, C.ink, 650);
      PAGES.forEach((p, i) => {
        const y = 671 + i * 33 + dy,
          from = i < 3 ? LOADS[i].at : T.home + 0.2,
          to = i < 2 ? from + 0.5 : i === 2 ? T.home : from + 0.2,
          on = t >= from && t < to,
          done = t >= to;
        K.fade(s(t, T.queue + 0.25 + i * 0.1, T.queue + 0.5 + i * 0.1, K.out), () => {
          if (on) K.box(797, y - 20, 136, 28, 6, 'rgba(114,174,230,.28)');
          K.mono(p, 806, y, 17, done ? C.mute : C.ink);
          if (done) K.tick(921, y - 5, 12);
        });
      });
    });
  });
  // the page breaks when its file is blocked, and is whole again when the file goes back
  const broken = s(t, T.block + 0.25, T.block + 0.55) * (1 - s(t, T.whole, T.whole + 0.25)),
    glow = s(t, T.whole, T.whole + 0.2) * (1 - s(t, T.whole + 0.45, T.whole + 0.95));
  const scan =
    LOADS.map(l => (t - l.at - 0.05) / 0.42).find(p => p > 0 && p < 1) ??
    (t < T.look + 1.6 ? (t - T.look - 0.45) / 1.05 : (t - T.look - 1.65) / 1.15);
  K.browser(t, 962, 590, 380, 310, 'Chromium', LOADS, { broken, glow, scan });
  K.phone(t, 1355, 682, 106, 218, LOADS, { broken, glow, scan });
  const fx = 1482,
    fw = 332;
  K.fade(s(t, T.look, T.look + 0.25), () => K.text('CSS and scripts on /shop', fx, 598, 18, C.sub, 550));
  FILES.forEach(([name, use, at], i) => {
    const show = s(t, T.look + 0.05 + i * 0.06, T.look + 0.35 + i * 0.06, K.out),
      y = rowY(i) - 11,
      x = fx + (1 - show) * 26,
      unused = !use,
      back = name === 'slider.js';
    const mark = unused ? s(t, at, at + 0.22, K.out) : 0,
      n = { 2: 0, 4: 0.1, 5: 0.2 }[i] ?? 0,
      blk = unused ? s(t, T.block + n, T.block + 0.22 + n) : 0,
      keep = back ? s(t, T.keep, T.keep + 0.25) : 0,
      safe = unused && !back ? s(t, T.safe + n * 0.6, T.safe + 0.25 + n * 0.6) : 0;
    const [label, col] =
      safe > 0.5
        ? ['safe to unload', C.green]
        : keep > 0.5
          ? ['needed, kept', C.blue]
          : blk > 0.5
            ? ['blocked', C.amber]
            : mark > 0.5
              ? ['unused', C.amber]
              : [];
    K.fade(show * (1 - 0.55 * blk * (1 - keep) * (1 - safe)), () => {
      K.row(x, y, fw, name, col, label);
      if (!label) K.bar(x + 182, y + 15, 138, use * s(t, at - 0.35, at + 0.1, K.out));
      K.g.fillStyle = C.amber;
      K.g.fillRect(x + 14, y + 18.5, blk * (1 - keep) * (1 - safe) * name.length * 10.9, 2.6);
    });
  });
  K.fade(s(t, T.block + 0.52, T.block + 0.68, K.out) * (1 - s(t, T.whole - 0.1, T.whole + 0.05)), () =>
    K.pill('Page changed', 1152, 716, 19, '#fff', C.red),
  );
  const f = s(t, T.keep + 0.02, T.keep + 0.48);
  if (f > 0 && f < 1)
    K.fade(1 - s(t, T.keep + 0.4, T.keep + 0.48), () =>
      K.pill(
        'slider.js',
        ...along(
          [
            [1500, rowY(4) + 8],
            [1420, 800],
            [1330, 740],
            [1152, 716],
          ],
          f,
        ),
        18,
        C.onBlue,
        C.blue,
      ),
    );
}

function travel(t) {
  // request: plugin -> service
  if (t > T.press + 0.2 && t < T.reserve - 0.1)
    K.fade(s(t, T.press + 0.2, T.press + 0.33) * (1 - s(t, T.reserve - 0.35, T.reserve - 0.15)), () =>
      K.pill(
        '4 pages',
        ...along(
          [
            [436, 470],
            [560, 440],
            [900, 350],
            [1162, 272],
          ],
          s(t, T.press + 0.28, T.press + 1.23),
        ),
        19,
        C.onBlue,
        C.blue,
      ),
    );
  // job token: service -> plugin -> worker
  const a = s(t, T.leave, T.leave + 0.5),
    b = s(t, T.leave + 0.5, T.leave + 1.1),
    at =
      b > 0
        ? along(
            [
              [560, 350],
              [560, 540],
              [760, 600],
              [866, 640],
            ],
            b,
          )
        : along(
            [
              [1130, 362],
              [960, 362],
              [720, 300],
              [560, 350],
            ],
            a,
          );
  if (t > T.token && t < T.leave + 1.25)
    K.ticket(
      'job token',
      ...at,
      Math.max(0, K.pop(K.clamp((t - T.token) / 0.32))) * mix(1, 0.9, b),
      1 - s(t, T.leave + 1.08, T.leave + 1.24),
    );
  // results: worker -> plugin -> Code Unloader
  const p = s(t, T.home + 0.05, T.home + 0.3),
    q = s(t, T.home + 0.2, T.home + 0.85),
    r = s(t, T.home + 0.85, T.home + 1.15);
  if (t > T.home && t < T.home + 1.3)
    [
      ['forms.css', 2],
      ['chat.js', 5],
    ].forEach(([n, i], j) => {
      const o = (j - 0.5) * 34;
      let [x, y] = [mix(1646, 1500, p), mix(rowY(i) + 8, 760 + o, p)];
      if (q > 0)
        [x, y] = along(
          [
            [1500, 760 + o],
            [1000, 775 + o],
            [640, 745 + o],
            [430, 452 + o],
          ],
          q,
        );
      if (r > 0) [x, y] = [mix(430, 300, s(t, T.home + 0.85, T.home + 1)), mix(452 + o, 712 + j * 58, r)];
      K.fade(s(t, T.home + 0.02, T.home + 0.15) * (1 - s(t, T.home + 1.13, T.home + 1.28)), () =>
        K.pill(n, x, y, 20, C.onGreen, C.green),
      );
    });
}

K.scene(
  [
    { box: [110, 220, 440, 330], pad: 51 }, // the plugin
    { box: [760, 150, 480, 166], pad: 179, from: line(2).start - 0.72, to: line(2).start + 0.23 }, // the service
    { box: [780, 590, 660, 220], pad: 138, from: T.leave + 0.25, to: T.leave + 1.15 }, // the worker's queue and browsers
    { box: [962, 590, 854, 316], pad: 41, from: T.look, to: T.look + 0.75 }, // browsers and file list
    { all: true, from: T.home - 0.1, to: T.home + 1 }, // the whole map
  ],
  t => {
    wires(t);
    plugin(t);
    saas(t);
    worker(t);
    travel(t);
    K.lockup(t, T.home + 0.8, 1319, 232, {
      brand: 'Dr. Speed',
      product: 'AI Assets Scanner',
      tagline: 'Project 1: how a scan flows',
    });
  },
);
