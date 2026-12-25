// A drawing of a town at night with one light per phone, for sending a Drop (restaurant demo and owners page).
// BopsyCity(canvas, signElement, { most, onArrive }) -> { start, stop, send, reset }. The lights are made up: nobody's location.
//
// How it works: the town is a grid of blocks, streets on the half numbers, one unit = one block. It is painted once per size
// into still pictures (night, lit, glowing edges, street mask); each frame only copies those and adds small light sprites.
window.BopsyCity = (cv, sign, { most = 24, onArrive = () => 0 } = {}) => {
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const g = cv.getContext('2d'), TAU = Math.PI * 2;
  const sheet = () => { const c = document.createElement('canvas'); c.q = c.getContext('2d'); return c; };
  const night = sheet(), lit = sheet(), edges = sheet(), mask = sheet(), haze = sheet();
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), mix = (a, b, k) => a + (b - a) * k;
  let painted = '', W = 0, H = 0, R = 1, S = .5, cx, hy, f, h, PD, tall, raf = 0, t0 = 0, arrived = 0, seed = 7, due = 0, hit = 0, u = 1;
  let boxes = [], phones = [], cars = [], lanes = [], bubbles = [], runners = [];
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const P = (x, d, e = 0) => [cx + (f * x) / d, hy + (f * (h - e)) / d];
  const rgb = (c, k = 1, add = [0, 0, 0]) => `rgb(${c.map((v, i) => Math.round(clamp(v * k + add[i], 0, 255))).join()})`;
  const poly = (q, pts) => { q.beginPath(); pts.forEach((p, i) => (i ? q.lineTo(p[0], p[1]) : q.moveTo(p[0], p[1]))); q.closePath(); };

  // ---------- small light pictures ----------
  const sprite = (w, hh, draw) => { const s = sheet(); s.width = w; s.height = hh; draw(s.q, w, hh); return s; };
  const glow = (c, core = '#fff', tight = .13) => sprite(64, 64, (q) => { const r = q.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, core); r.addColorStop(tight, `rgba(${c},.95)`); r.addColorStop(tight * 2.1, `rgba(${c},.34)`); r.addColorStop(.6, `rgba(${c},.08)`); r.addColorStop(1, `rgba(${c},0)`); q.fillStyle = r; q.fillRect(0, 0, 64, 64); });
  const soft = (c) => sprite(128, 128, (q) => { const r = q.createRadialGradient(64, 64, 0, 64, 64, 64); for (let i = 0; i <= 10; i++) r.addColorStop(i / 10, `rgba(${c},${((1 - i / 10) ** 2.2).toFixed(3)})`); q.fillStyle = r; q.fillRect(0, 0, 128, 128); });
  const RED = glow('255,90,78', '#FFE0DA'), GOLD = glow('242,179,61', '#FFF6E2'), LAMP = glow('255,190,120', '#FFF1DC', .08);
  const SGOLD = soft('242,179,61'), SRED = soft('255,90,78'), SWARM = soft('255,227,168'), SDARK = soft('14,9,8');
  // A phone lying in the dark: a little upright screen with a halo.
  const handset = (top, bottom, halo, a, note) => sprite(96, 96, (q) => { q.globalAlpha = a; q.drawImage(halo, 0, 0, 96, 96); q.globalAlpha = a * .8; q.drawImage(halo, 18, 14, 60, 68); q.globalAlpha = 1; q.fillStyle = '#1b0f0c'; q.beginPath(); q.roundRect(37, 30, 22, 38, 6); q.fill(); const l = q.createLinearGradient(0, 32, 0, 66); l.addColorStop(0, top); l.addColorStop(1, bottom); q.fillStyle = l; q.beginPath(); q.roundRect(39, 32, 18, 34, 4.4); q.fill(); if (note) { q.fillStyle = '#FF5A4E'; q.beginPath(); q.roundRect(41, 39, 14, 8, 2.5); q.fill(); } });
  const PH0 = handset('#E0584C', '#7d2a23', SRED, .6), PH1 = handset('#FFF6DE', '#F7BE4F', SGOLD, 1, 1);
  const STREAK = sprite(16, 128, (q) => { for (let y = 0; y < 128; y++) { const k = y / 127, l = q.createLinearGradient(0, 0, 16, 0), a = k ** 1.8; l.addColorStop(0, 'rgba(255,200,110,0)'); l.addColorStop(.5, `rgba(255,236,196,${a})`); l.addColorStop(1, 'rgba(255,200,110,0)'); q.fillStyle = l; q.fillRect(0, y, 16, 1); } });
  const BUZZ = sprite(96, 96, (q) => { q.strokeStyle = 'rgba(255,227,168,.25)'; q.lineWidth = 9; q.beginPath(); q.arc(48, 48, 40, 0, TAU); q.stroke(); q.strokeStyle = '#FFE3A8'; q.lineWidth = 2.5; q.beginPath(); q.arc(48, 48, 40, 0, TAU); q.stroke(); });
  // The beam: fades at the sides, at the top, and at the bottom so the name stays readable.
  const BEAM = sprite(128, 256, (q) => { for (let y = 0; y < 256; y++) { const k = 1 - y / 255, half = mix(13, 60, k ** .8), a = (1 - k) ** 1.5 * clamp(k / .16) ** 1.2, l = q.createLinearGradient(64 - half, 0, 64 + half, 0); for (let i = 0; i <= 8; i++) { const e = Math.abs(i / 4 - 1); l.addColorStop(i / 8, `rgba(255,${Math.round(mix(196, 100, e))},${Math.round(mix(160, 80, e))},${(a * (1 - e * e) ** 2).toFixed(3)})`); } q.fillStyle = l; q.fillRect(64 - half, y, half * 2, 1); } });
  const BUBBLE = sprite(148, 68, (q) => { q.fillStyle = '#F6ECE8'; q.beginPath(); q.roundRect(2, 2, 144, 54, 16); q.fill(); q.beginPath(); q.moveTo(66, 55); q.lineTo(82, 55); q.lineTo(74, 65); q.fill(); q.fillStyle = '#FF5A4E'; q.beginPath(); q.roundRect(12, 12, 34, 34, 9); q.fill(); q.fillStyle = '#FFE9E4'; q.beginPath(); q.moveTo(31, 17); q.lineTo(21, 31); q.lineTo(28, 31); q.lineTo(26, 41); q.lineTo(37, 26); q.lineTo(30, 26); q.fill(); q.fillStyle = '#4a3a36'; q.beginPath(); q.roundRect(56, 16, 74, 8, 4); q.fill(); q.fillStyle = '#a89a95'; q.beginPath(); q.roundRect(56, 32, 52, 7, 3.5); q.fill(); });

  // ---------- the town ----------
  function plan() {
    boxes = []; seed = 7;
    const far = Math.round(PD * 2.5), add = (x1, x2, d1, d2, e, o) => { const c = (x1 + x2) / 2, half = (W * .56) * d1 / f; if (x2 < -half - 1 || x1 > half + 1) return; boxes.push({ x1, x2, d1, d2, e, near: Math.hypot(c, (d1 + d2) / 2 - PD), n: Math.floor(rnd() * 1e6), full: rnd(), ...o }); };
    // Way out: a hazy downtown, tallest off to the right, low in the middle under the big number.
    for (let d = PD * 6.4; d > far + 2; d *= .9) { const half = W * .56 * d / f; for (let x = -half - 2; x < half + 2;) { const w = mix(.5, 1.5, rnd()) * d / 34, s = (cx + f * (x + w / 2) / d) / W, up = .16 + 1.15 * Math.exp(-(((s - .82) / .13) ** 2)) + .62 * Math.exp(-(((s - .2) / .15) ** 2)); add(x, x + w * .93, d, d + .4, h * mix(.28, .62, rnd()) + (rnd() ** 1.6) * up * H * .15 * d / f, { flat: 1 }); x += w; } }
    for (let r = far; r >= Math.floor(PD * .34); r--) {
      const half = Math.ceil(W * .56 * (r + .5) / f) + 1, row = [];
      for (let c = -half; c <= half; c++) {
        if (r === PD && Math.abs(c) < 2) continue; // the restaurant's own block
        if (r < PD && !c || r === PD - 1 && Math.abs(c) < 2) continue; // its plaza, and the avenue up to its door
        const off = Math.hypot(c, r - PD), ahead = r < PD, cap = off < 2.6 ? .3 : ahead ? .52 : mix(.6, 1.9, clamp((r - PD) / (far - PD)));
        const x0 = c - .37, x3 = c + .37, d0 = r - .36, d3 = r + .36, tallOne = rnd() < .13 ? 1.7 : 1, up = () => mix(.16, cap, rnd() ** 1.5) * (ahead ? 1 : tallOne);
        const cutX = mix(.35, .65, rnd()), cutD = mix(.4, .6, rnd()), xm = mix(x0, x3, cutX), dm = mix(d0, d3, cutD), kind = rnd();
        const g1 = .022;
        if (kind < .16) row.push([x0 + .04, x3 - .04, d0 + .04, d3 - .04, up() * 1.15]);
        else if (kind < .5) { row.push([x0, xm - g1, dm + g1, d3, up()], [xm + g1, x3, dm + g1, d3, up()], [x0, xm - g1, d0, dm - g1, up() * .85], [xm + g1, x3, d0, dm - g1, up() * .85]); }
        else if (kind < .76) row.push([x0, x3, dm + g1, d3, up()], [x0, xm - g1, d0, dm - g1, up() * .8], [xm + g1, x3, d0 + .05, dm - g1, up() * .8]);
        else row.push([x0, xm - g1, d0, d3, up()], [xm + g1, x3, d0, d3, up()]);
      }
      row.sort((a, b) => (b[2] + b[3]) - (a[2] + a[3]) || Math.abs(b[0] + b[1]) - Math.abs(a[0] + a[1])).forEach((b) => add(...b));
      if (r === PD) boxes.push({ place: 1, x1: -1, x2: 1, d1: PD - .42, d2: PD + .34, e: .66, near: 0 });
    }
    boxes.forEach((b) => {
      const { x1, x2, d1, d2, e } = b, top = e < h, o = (x, d, y) => P(x, d, y);
      b.hull = b.flat || (x1 <= 0 && x2 >= 0) ? [o(x1, d1, 0), o(x1, d1, e), ...(top && !b.flat ? [o(x1, d2, e), o(x2, d2, e)] : []), o(x2, d1, e), o(x2, d1, 0)]
        : x1 > 0 ? [o(x2, d1, 0), o(x2, d1, e), ...(top ? [o(x2, d2, e)] : [o(x1, d1, e)]), o(x1, d2, e), o(x1, d2, 0), o(x1, d1, 0)]
          : [o(x1, d1, 0), o(x1, d1, e), ...(top ? [o(x1, d2, e)] : [o(x2, d1, e)]), o(x2, d2, e), o(x2, d2, 0), o(x2, d1, 0)];
      const xs = b.hull.map((p) => p[0]), ys = b.hull.map((p) => p[1]); b.l = Math.min(...xs); b.r = Math.max(...xs); b.t = Math.min(...ys); b.b = Math.max(...ys);
    });
    boxes = boxes.filter((b) => b.r > 0 && b.l < W && b.t < H);
  }
  const inside = (pts, x, y) => { let k = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const a = pts[i], b = pts[j]; if ((a[1] > y) !== (b[1] > y) && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) k = !k; } return k; };
  const hidden = (x, d) => { const [sx, sy] = P(x, d); return boxes.some((b) => b.d1 < d && sx > b.l && sx < b.r && sy > b.t && sy < b.b && inside(b.hull, sx, sy)); };

  function building(q, b, on) {
    const { x1, x2, d1, d2, e } = b, fog = clamp((d1 - PD * .8) / (PD * 4)) ** .8, warm = clamp(1 - b.near / (PD * .55)) ** 1.6, z = f / d1;
    const base = [mix(27, 60, fog), mix(18, 32, fog), mix(17, 26, fog)], k = on ? 1.16 : 1, foot = on ? [58, 34, 12] : [30, 15, 10], fk = 1 - fog * .8;
    const face = (shade, p, y2, red) => { const l = q.createLinearGradient(0, p[1], 0, y2); l.addColorStop(0, rgb(base, shade * k, [red * 26, red * 5, red * 3])); l.addColorStop(1, rgb(base, shade * k, [foot[0] * fk * shade + red * 74, foot[1] * fk * shade + red * 20, foot[2] * fk * shade + red * 12])); q.fillStyle = l; };
    const rim = on ? `rgba(255,205,125,${.3 + warm * .3 - fog * .16})` : `rgba(255,${Math.round(mix(178, 120, warm))},${Math.round(mix(140, 100, warm))},${.17 + warm * .4 - fog * .1})`;
    const a = P(x1, d1, e), c = P(x2, d1), side = b.flat ? null : x1 > 0 ? x1 : x2 < 0 ? x2 : null, lights = (on ? .56 : .3) * (1 - fog * .35), many = lights * mix(.35, 1.6, b.full), tone = b.n % 3;
    let n = b.n; const roll = () => ((n = (n * 1103 + 12345) % 1000003) / 1000003);
    const pitch = Math.max(.052, 2.7 / z), floor = Math.max(.068, 3.3 / z), rows = Math.floor((e - .05) / floor), dim = (1 - fog * .3) * (on ? 1.15 : 1);
    const pane = (v) => `rgba(255,${[198, 176, 218][tone]},${[112, 78, 150][tone]},${v * dim})`;
    if (side !== null) {
      const s1 = P(side, d1), s2 = P(side, d2); poly(q, [s1, s2, P(side, d2, e), P(side, d1, e)]); face(.7, P(side, d1, e), s1[1], warm * .9); q.fill();
      if (Math.abs(s1[0] - s2[0]) > 5) { const cols = Math.floor((d2 - d1 - .03) / (pitch * 1.25)); for (let r = 0; r < rows; r++) for (let i = 0; i < cols; i++) { if (roll() > many) continue; const dd = d1 + .03 + i * pitch * 1.25, y = e - .045 - r * floor; q.fillStyle = pane(.25 + roll() * .4); poly(q, [P(side, dd, y), P(side, dd + pitch * .7, y), P(side, dd + pitch * .7, y - floor * .52), P(side, dd, y - floor * .52)]); q.fill(); } }
    }
    if (e < h && !b.flat) {
      poly(q, [a, P(x2, d1, e), P(x2, d2, e), P(x1, d2, e)]); q.fillStyle = rgb(base, .66 * k, [warm * 22 + (on ? 6 : 0), warm * 4 + (on ? 3 : 0), warm * 3]); q.fill();
      q.strokeStyle = rim; q.lineWidth = .5; q.globalAlpha = .55; q.stroke(); q.globalAlpha = 1;
      if (z > 60 && x2 - x1 > .2) { // a parapet, a skylight or two, and boxes on the roof
        const inset = .025, rp = (k, m) => P(mix(x1 + inset, x2 - inset, k), mix(d1 + inset, d2 - inset, m), e); q.strokeStyle = 'rgba(0,0,0,.4)'; q.lineWidth = 1.4; poly(q, [rp(0, 0), rp(1, 0), rp(1, 1), rp(0, 1)]); q.stroke();
        for (let i = 0; i < 3; i++) if (roll() < .55) { const k = .1 + roll() * .55, m = .15 + roll() * .5, kw = .07 / (x2 - x1), mw = .11 / (d2 - d1); for (let j = 0; j < 2; j++) { const o = k + j * kw * 1.25; poly(q, [rp(o, m), rp(o + kw, m), rp(o + kw, m + mw), rp(o, m + mw)]); q.fillStyle = `rgba(255,${on ? 190 : 170},${on ? 100 : 110},${(on ? .5 : .26) * (.5 + roll() * .5)})`; q.fill(); } }
      }
      if (z > 60 && x2 - x1 > .2) for (let i = 0; i < 3; i++) { const w = mix(.04, .09, roll()), x = mix(x1 + .04, x2 - .14, roll()), d = mix(d1 + .05, d2 - .1, roll()), t = P(x, d, e + .04), m = P(x + w, d, e); q.fillStyle = rgb(base, 1.15 * k); q.fillRect(t[0], t[1], m[0] - t[0], m[1] - t[1]); q.fillStyle = rgb(base, .9 * k); poly(q, [t, P(x + w, d, e + .04), P(x + w, d + w, e + .04), P(x, d + w, e + .04)]); q.fill(); }
    }
    q.beginPath(); q.rect(a[0], a[1], c[0] - a[0], c[1] - a[1]); face(1, a, c[1], warm * (d1 > PD ? .8 : .12)); q.fill();
    const cols = Math.floor((x2 - x1 - .03) / pitch), pad = (x2 - x1 - cols * pitch) / 2, ww = Math.max(.9, z * pitch * .5), wh = Math.max(1, z * floor * .5);
    if (cols > 0) for (let r = 0; r < rows; r++) { const busy = many * mix(.55, 1.5, roll()); for (let i = 0; i < cols; i++) { const o = roll(); if (o > busy) { if (z > 90) { q.fillStyle = 'rgba(0,0,0,.28)'; q.fillRect(a[0] + (pad + (i + .25) * pitch) * z, a[1] + (.035 + r * floor) * z, ww, wh); } continue; } q.fillStyle = pane(.28 + (o / busy) ** 3 * .75); q.fillRect(a[0] + (pad + (i + .25) * pitch) * z, a[1] + (.035 + r * floor) * z, ww, wh); } }
    q.strokeStyle = rim; q.lineWidth = z > 70 ? 1.1 : .8; q.beginPath(); q.moveTo(a[0], a[1]); q.lineTo(c[0], a[1]); q.stroke();
    if (b.flat && e > h * 1.1 && b.n % 4 === 0) { q.globalAlpha = .6; q.beginPath(); q.moveTo((a[0] + c[0]) / 2, a[1]); q.lineTo((a[0] + c[0]) / 2, a[1] - 7); q.stroke(); q.fillStyle = '#FF5A4E'; q.globalAlpha = .9; q.fillRect((a[0] + c[0]) / 2 - .8, a[1] - 8, 1.6, 1.6); q.globalAlpha = 1; }
  }

  // The restaurant: the one place in town with every light on.
  function place(q, b, on) {
    const { x1, x2, d1, d2, e } = b, z = f / d1, [l, t] = P(x1, d1, e), [r, y] = P(x2, d1), w = r - l, hh = y - t, X = (k) => l + w * k, Y = (k) => t + hh * k;
    q.globalCompositeOperation = 'lighter';
    [[SRED, 3.1, .95, .5], [SGOLD, 2.1, .6, on ? .85 : .6], [SWARM, 1.2, .3, .5]].forEach(([s, a, c, o]) => { q.globalAlpha = o; q.drawImage(s, cx - a * z, y + z * .1 - c * z, a * 2 * z, c * 2 * z); });
    q.globalAlpha = 1; q.globalCompositeOperation = 'source-over';
    const roof = [P(x1, d1, e), P(x2, d1, e), P(x2, d2, e), P(x1, d2, e)]; poly(q, roof); q.fillStyle = '#2a1210'; q.fill();
    const wall = q.createLinearGradient(0, t, 0, y); wall.addColorStop(0, '#4d1a15'); wall.addColorStop(1, '#8a3222'); q.fillStyle = wall; q.fillRect(l, t, w, hh);
    // Big bright windows, people inside, a door in the middle.
    const glass = q.createLinearGradient(0, Y(.4), 0, y); glass.addColorStop(0, '#FFF3D6'); glass.addColorStop(.55, '#FFD98C'); glass.addColorStop(1, '#F2A63D');
    [[.05, .18], [.25, .16], [.59, .16], [.77, .18]].forEach(([k, s], i) => { q.fillStyle = glass; q.fillRect(X(k), Y(.42), w * s, hh * .42); q.fillStyle = 'rgba(74,24,16,.8)'; for (let j = 0; j < 3; j++) { const px = X(k + s * (.2 + j * .3)), pr = hh * .052 * (1 + ((i + j) % 2) * .15); q.beginPath(); q.arc(px, Y(.665 + ((i * 2 + j) % 3) * .018), pr, 0, TAU); q.fill(); q.beginPath(); q.ellipse(px, Y(.845), pr * 1.8, hh * .12, 0, Math.PI, TAU); q.fill(); } q.fillStyle = '#5a1d15'; q.fillRect(X(k + s / 2) - .6, Y(.42), 1.2, hh * .42); });
    q.fillStyle = '#FFF6E2'; q.fillRect(X(.445), Y(.44), w * .11, hh * .56); q.fillStyle = '#7a2a1c'; q.fillRect(X(.5) - .7, Y(.44), 1.4, hh * .56);
    for (let i = 0; i < 20; i++) { q.fillStyle = i % 2 ? '#FFEDE2' : '#FF5A4E'; q.beginPath(); q.moveTo(X(i / 20), Y(.24)); q.lineTo(X((i + 1) / 20), Y(.24)); q.lineTo(X((i + 1) / 20 * 1.03 - .015), Y(.4)); q.arc(X((i + .5) / 20 * 1.03 - .015), Y(.4), w / 40 * 1.03, 0, Math.PI); q.closePath(); q.fill(); }
    const shade = q.createLinearGradient(0, Y(.24), 0, Y(.45)); shade.addColorStop(0, 'rgba(60,14,10,.42)'); shade.addColorStop(1, 'rgba(60,14,10,0)'); q.fillStyle = shade; q.fillRect(l, Y(.24), w, hh * .21);
    q.lineJoin = 'round'; [[7, .14], [3.4, .4], [1.5, 1]].forEach(([lw, a]) => { q.globalAlpha = a; q.strokeStyle = a === 1 ? '#FFC9C2' : '#FF5A4E'; q.lineWidth = lw; poly(q, roof); q.stroke(); q.beginPath(); q.moveTo(l, t); q.lineTo(l, y); q.moveTo(r, t); q.lineTo(r, y); q.stroke(); });
    q.globalCompositeOperation = 'lighter'; q.globalAlpha = 1;
    for (let i = 0; i <= 16; i++) q.drawImage(LAMP, X(i / 16) - z * .06, Y(.12) - z * .06, z * .12, z * .12);
    // Its light lying on the wet street.
    [[.14, SGOLD], [.33, SGOLD], [.5, SWARM], [.67, SGOLD], [.86, SGOLD]].forEach(([k, s], i) => { q.globalAlpha = i === 2 ? .7 : .5; q.drawImage(s, X(k) - w * .09, y - z * .5, w * .18, z * 1.7); });
    q.globalAlpha = on ? .4 : .3; q.drawImage(on ? SGOLD : SRED, cx - w * .34, y - z * 2, w * .68, z * 5.4);
    q.globalAlpha = 1; q.globalCompositeOperation = 'source-over';
  }

  function streets(q, on) {
    const near = PD * .3, far = PD * 6, strip = (a, b, c, d, col) => { poly(q, [a, b, c, d]); q.fillStyle = col; q.fill(); };
    const ground = q.createLinearGradient(0, hy, 0, H); ground.addColorStop(0, on ? '#4a2814' : '#331913'); ground.addColorStop(.22, on ? '#26150d' : '#1b100e'); ground.addColorStop(1, '#0d0807'); q.fillStyle = ground; q.fillRect(0, hy, W, H - hy);
    const wet = (d) => (on ? .42 : .22) * clamp(1.25 - Math.abs(d - PD) / (PD * 1.6), .25, 1), half = Math.ceil(PD * 2.6 * W * .56 / f) + 1;
    for (let r = Math.round(PD * 2.6); r > near; r--) { const a = P(-half, r - .5 + .13), b = P(half, r - .5 - .13); const col = `rgba(255,${on ? 176 : 122},${on ? 84 : 84},${wet(r) * .75})`, dd = r - .5; if (r > PD) strip([0, a[1]], [W, a[1]], [W, b[1]], [0, b[1]], col); else for (const m of [-1, 1]) strip(P(m * .63, dd + .13), P(m * half, dd + .13), P(m * half, dd - .13), P(m * .63, dd - .13), col); }
    for (let c = -half; c < half; c++) { const x = c + .5, from = near, to = PD * 2.6, a = P(x, to), b = P(x, from), l = q.createLinearGradient(0, a[1], 0, Math.min(H, b[1])); l.addColorStop(0, `rgba(255,170,95,${on ? .42 : .24})`); l.addColorStop(.4, `rgba(255,${on ? 170 : 125},${on ? 80 : 85},${on ? .34 : .19})`); l.addColorStop(1, `rgba(255,130,80,${on ? .2 : .12})`); if (Math.abs(x) < 1) strip(P(x - .13, to), P(x + .13, to), P(x + .13, PD + .5), P(x - .13, PD + .5), l); else strip(P(x - .13, to), P(x + .13, to), P(x + .13, from), P(x - .13, from), l); }
    // The avenue to the front door, glowing red like the button at the end of it.
    const top = P(0, PD - .5)[1], av = q.createLinearGradient(0, top, 0, H); av.addColorStop(0, on ? 'rgba(255,190,100,.5)' : 'rgba(255,120,90,.42)'); av.addColorStop(.35, on ? 'rgba(242,170,70,.24)' : 'rgba(255,90,78,.2)'); av.addColorStop(1, on ? 'rgba(242,150,61,.14)' : 'rgba(255,90,78,.13)'); strip(P(-.62, PD - .5), P(.62, PD - .5), P(.62, near), P(-.62, near), av);
    q.lineWidth = 1; for (const x of [-.6, .6]) { q.strokeStyle = on ? 'rgba(255,220,150,.5)' : 'rgba(255,150,125,.38)'; q.beginPath(); q.moveTo(...P(x, PD - .5)); q.lineTo(...P(x, near)); q.stroke(); }
    for (let d = PD - .9; d > near; d -= .3) strip(P(-.012, d), P(.012, d), P(.012, d - .14), P(-.012, d - .14), on ? 'rgba(255,227,168,.4)' : 'rgba(255,170,150,.3)');
    for (let i = -7; i <= 7; i++) strip(P(i * .08 - .02, PD - .72), P(i * .08 + .02, PD - .72), P(i * .08 + .02, PD - .9), P(i * .08 - .02, PD - .9), on ? 'rgba(255,227,168,.34)' : 'rgba(255,200,170,.26)');
    // Long-exposure car trails.
    q.globalCompositeOperation = 'lighter';
    for (let c = -half; c < half; c++) for (const [o, col] of [[-.045, '255,90,78'], [.045, '255,214,160']]) { const x = c + .5 + o, to = Math.abs(x) < 1 ? PD + .5 : near; q.strokeStyle = `rgba(${col},${(on ? .34 : .2) * (.4 + rnd() * .6)})`; q.lineWidth = 1; q.beginPath(); q.moveTo(...P(x, PD * 2.6)); q.lineTo(...P(x, to)); q.stroke(); }
    q.globalCompositeOperation = 'source-over';
  }

  function paint() {
    const flash = [night, lit];
    for (const c of [...flash, edges]) { c.width = W * R; c.height = H * R; c.q.setTransform(R, 0, 0, R, 0, 0); }
    for (const c of [mask, haze]) { c.width = Math.ceil(W * S); c.height = Math.ceil(H * S); c.q.setTransform(S, 0, 0, S, 0, 0); }
    flash.forEach((c, on) => {
      const q = c.q, sky = q.createLinearGradient(0, 0, 0, hy); sky.addColorStop(0, '#0f0a09'); sky.addColorStop(.5, '#160e0d'); sky.addColorStop(1, on ? '#3a2013' : '#2f1713'); q.fillStyle = sky; q.fillRect(0, 0, W, hy + 1);
      seed = 99; for (let i = 0; i < 70; i++) { q.fillStyle = `rgba(255,235,220,${rnd() * .34})`; const s = rnd() < .12 ? 1.5 : .9; q.fillRect(rnd() * W, rnd() * hy * .85, s, s); }
      q.globalCompositeOperation = 'lighter'; q.globalAlpha = on ? .3 : .24; q.drawImage(on ? SGOLD : SRED, W * .82 - W * .42, hy - H * .2, W * .84, H * .4); q.globalAlpha = on ? .16 : .1; q.drawImage(SGOLD, -W * .25, hy - H * .13, W * .9, H * .26); q.globalAlpha = 1; q.globalCompositeOperation = 'source-over';
      seed = 31; streets(q, on);
      let fogged = false;
      for (const b of boxes) {
        if (!b.flat && !fogged) { fogged = true; const m = q.createLinearGradient(0, hy - H * .06, 0, hy + H * .2), v = on ? '96,56,28' : '74,34,27'; m.addColorStop(0, `rgba(${v},0)`); m.addColorStop(.36, `rgba(${v},${on ? .46 : .36})`); m.addColorStop(1, `rgba(${v},0)`); q.fillStyle = m; q.fillRect(0, hy - H * .06, W, H * .26); }
        b.place ? place(q, b, on) : building(q, b, on);
      }
      // Street lamps, with their light smeared on the wet road.
      q.globalCompositeOperation = 'lighter';
      for (let r = Math.round(PD * 2.2); r > PD * .34; r--) for (let k = -14; k < 14; k++) { const x = k + .5 + (Math.abs(k + .5) < 1 && r <= PD ? Math.sign(k + .5) * .1 : .1), d = r - .5 + .12, p = P(x, d), z = f / d; if (p[0] < -20 || p[0] > W + 20 || hidden(x, d) || (r === PD && Math.abs(x) < 1.2)) continue; q.globalAlpha = on ? .3 : .2; q.drawImage(SGOLD, p[0] - z * .3, p[1] - z * .1, z * .6, z * .2); q.globalAlpha = on ? .5 : .34; q.drawImage(LAMP, p[0] - z * .03, p[1] - z * .05, z * .06, z * .44); q.globalAlpha = .9; q.drawImage(LAMP, p[0] - z * .07, p[1] - z * .2, z * .14, z * .14); }
      q.globalAlpha = 1; q.globalCompositeOperation = 'source-over';
      // Quiet places for the words that sit on top.
      const [sx, sy] = P(0, PD - .42, .7), sw = (tall ? .8 : 1) * u * 1.9; q.globalAlpha = .62; q.drawImage(SDARK, sx - sw, sy - u * 1.6, sw * 2, u * 2.25); q.globalAlpha = 1;
      const dark = (x2, y2, a, m) => { const l = q.createLinearGradient(0, 0, x2, y2); l.addColorStop(0, `rgba(15,10,9,${a})`); l.addColorStop(m, `rgba(15,10,9,${a * .8})`); l.addColorStop(1, 'rgba(15,10,9,0)'); q.fillStyle = l; q.fillRect(0, 0, W, H); };
      tall ? dark(0, H * .56, on ? .5 : .82, .7) : dark(W * .5, 0, on ? .35 : .74, .5);
      const low = q.createLinearGradient(0, H * .74, 0, H); low.addColorStop(0, 'rgba(12,8,7,0)'); low.addColorStop(1, 'rgba(12,8,7,.6)'); q.fillStyle = low; q.fillRect(0, H * .74, W, H * .26);
      if (W >= 500) { q.globalAlpha = .8; q.drawImage(SDARK, -120, H - 130, 440, 220); q.globalAlpha = 1; } // the small print, bottom left
      const grain = sprite(96, 96, (n) => { for (let i = 0; i < 2600; i++) { n.fillStyle = rnd() < .5 ? 'rgba(255,240,225,.012)' : 'rgba(0,0,0,.035)'; n.fillRect(Math.floor(rnd() * 96), Math.floor(rnd() * 96), 1, 1); } }); q.fillStyle = q.createPattern(grain, 'repeat'); q.fillRect(0, 0, W, H);
    });
    // Where the wave can be seen (streets fully, buildings a little), and the building edges it lights.
    const m = mask.q, e = edges.q, fade = m.createLinearGradient(0, hy, 0, hy + H * .08); fade.addColorStop(0, 'rgba(0,0,0,0)'); fade.addColorStop(1, '#000'); m.fillStyle = fade; m.fillRect(0, hy, W, H);
    for (const b of boxes) {
      for (const q of [m, e]) { q.globalCompositeOperation = 'destination-out'; q.fillStyle = '#000'; poly(q, b.hull); q.fill(); q.globalCompositeOperation = 'source-over'; }
      m.fillStyle = 'rgba(0,0,0,.2)'; poly(m, b.hull); m.fill(); if (b.flat) continue;
      const { x1, x2, d1, d2, e: up } = b, a = P(x1, d1, up), c = P(x2, d1), side = x1 > 0 ? x1 : x2; e.fillStyle = 'rgba(242,179,61,.13)'; e.fill(); poly(e, b.hull); e.fill();
      const wash = e.createLinearGradient(0, a[1], 0, c[1]); wash.addColorStop(0, 'rgba(242,179,61,.05)'); wash.addColorStop(1, 'rgba(255,214,140,.5)'); e.fillStyle = wash; e.fillRect(a[0], a[1], c[0] - a[0], c[1] - a[1]);
      const line = () => { e.beginPath(); e.rect(a[0], a[1], c[0] - a[0], c[1] - a[1]); if (up < h) { e.moveTo(...a); e.lineTo(...P(x1, d2, up)); e.lineTo(...P(x2, d2, up)); e.lineTo(c[0], a[1]); } if (x1 > 0 || x2 < 0) { e.moveTo(...P(side, d2, up)); e.lineTo(...P(side, d2)); e.lineTo(...P(side, d1)); } e.stroke(); };
      e.strokeStyle = 'rgba(255,170,80,.3)'; e.lineWidth = 3.4; line(); e.strokeStyle = '#FFE3A8'; e.lineWidth = 1.1; line();
    }
  }

  // Phones on the streets you can see, cars on the same streets.
  function people() {
    seed = 23; phones = []; const want = Math.round(clamp(W * H / 2400, 150, 380)), gap = tall && W < 500 ? 8 : 10;
    for (let i = 0; i < 9000 && phones.length < want; i++) { const a = rnd() * TAU, r = 1.5 + PD * 1.45 * rnd() ** .8; let x = Math.cos(a) * r, d = PD + Math.sin(a) * r; if (rnd() < .62) x = Math.floor(x) + .5 + (rnd() - .5) * .2; else d = Math.floor(d) + .5 + (rnd() - .5) * .2; if (d < PD * .36) continue; const [sx, sy] = P(x, d); if (sx < 4 || sx > W - 4 || sy > H - 6 || (W >= 500 && sx < 240 && sy > H - 70) || (tall && Math.abs(sx - cx) < 96 && sy > H - 62) || hidden(x, d) || phones.some((p) => Math.hypot(p.x - sx, p.y - sy) < gap * clamp(PD / d, .5, 2))) continue; const off = Math.hypot(x, d - PD); phones.push({ gx: x, gd: d, x: sx, y: sy, off, t: when(off), z: clamp(f / d * .3, 8, 52), p: rnd() * TAU, k: rnd() }); }
    phones.sort((a, b) => b.gd - a.gd);
    // A few get a little message over them, clear of the card, the number and the big phone.
    bubbles = []; for (const p of [...phones].sort((a, b) => a.k - b.k)) { const s = clamp(PD / p.gd, .55, 1.15), w = 62 * s, x = p.x / W, y = p.y / H; const ok = tall ? y > (W < 500 ? .5 : .46) && y < .9 && (W < 500 ? x < .155 || x > .845 : x < .24 || x > .76) : x > .07 && x < .6 && y > (x < .4 ? .52 : .46) && y < .88 && (Math.abs(x - .53) > .1 || y > .66); if (!ok || p.x - w / 2 < 4 || p.x + w / 2 > W - 4 || bubbles.length > 6 || bubbles.some((b) => Math.abs(b.x - p.x) < 84 && Math.abs(b.y - p.y) < 62)) continue; bubbles.push({ x: p.x, y: p.y - p.z * .25, t: p.t, s: w / 148 }); }
    lanes = []; const lane = (way, c, a, b) => { const see = Array.from({ length: 60 }, (_, i) => { const v = mix(a, b, (i + .5) / 60), [x, y] = way ? P(c, v) : P(v, c); return x > -10 && x < W + 10 && y < H + 20 && !(way ? hidden(c, v) : hidden(v, c)); }); if (see.filter(Boolean).length > 5) lanes.push({ way, c, a, b, see }); };
    const half = Math.ceil(PD * 1.6 * W * .5 / f); for (let c = -half; c < half; c++) if (Math.abs(c + .5) > 1) lane(1, c + .5, PD * .36, PD * 2.4); else lane(1, c + .5, PD + .5, PD * 2.4); for (let r = Math.ceil(PD * .4); r < PD * 1.7; r++) lane(0, r + .5, -half, half);
    cars = lanes.length ? Array.from({ length: Math.round(clamp(W / 20, 20, 48)) }, () => ({ l: lanes[Math.floor(rnd() * lanes.length)], at: rnd(), dir: rnd() < .5 ? 1 : -1, v: mix(.35, .8, rnd()) })) : [];
  }

  function size() {
    const b = cv.getBoundingClientRect(); if (!b.width) return; const as = [b.width, b.height, devicePixelRatio].join(); W = b.width; H = b.height; if (as === painted) return; painted = as; R = Math.min(2, devicePixelRatio || 1); S = Math.min(1, R * .5);
    tall = H > W; PD = W < 500 ? 7 : tall ? 8 : 9; cx = W * (tall ? .5 : .53); hy = H * (tall ? .36 : .2); f = Math.max(W, H * .8) * .72; h = (H * (tall ? .3 : .37) * PD) / f; u = f / (PD - .42);
    cv.width = W * R; cv.height = H * R; plan(); paint(); people();
    const s = P(0, PD - .42, .72); sign.style.left = `${s[0]}px`; sign.style.top = `${s[1]}px`;
  }

  // ---------- every frame ----------
  const CHARGE = .55, reach = (s) => PD * (.4 * s + .13 * s * s), when = (r) => (-.4 + Math.sqrt(.16 + .52 * r / PD)) / .26;
  const dot = (img, x, y, r, a) => { g.globalAlpha = clamp(a); g.drawImage(img, x - r, y - r, r * 2, r * 2); };
  // A circle on the ground (raised by e), kept in front of the camera.
  function circle(q, r, e = 0) { q.beginPath(); for (let i = 0; i <= 72; i++) { const a = i / 72 * TAU, p = P(Math.cos(a) * r, Math.max(PD * .3, PD + Math.sin(a) * r), e); i ? q.lineTo(p[0], p[1]) : q.moveTo(p[0], p[1]); } q.closePath(); }
  const lines = (q, col, a, w) => { q.strokeStyle = col; q.globalAlpha = clamp(a); q.lineWidth = w; q.stroke(); };
  function shock(s) {
    const r = reach(s), a = clamp(1.25 - s / 2.9), q = haze.q, fat = u / 78 * clamp(r / 3.6, .35, 1);
    q.globalCompositeOperation = 'source-over'; q.globalAlpha = 1; q.clearRect(0, 0, W, H); q.globalCompositeOperation = 'lighter'; q.lineJoin = 'round';
    circle(q, r * .93); lines(q, '#FF5A4E', a * .5, 46 * fat); circle(q, r * .975); lines(q, '#F2B33D', a * .7, 22 * fat); circle(q, r); lines(q, '#FFE3A8', a, 9 * fat);
    if (s > .3) { circle(q, reach(s - .3)); lines(q, '#FF5A4E', a * .75, 7 * fat); } if (s > .62) { circle(q, reach(s - .62)); lines(q, '#F2B33D', a * .45, 4 * fat); }
    q.globalCompositeOperation = 'destination-in'; q.globalAlpha = 1; q.drawImage(mask, 0, 0, W, H); q.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 5; i++) { circle(q, r, i * .07); lines(q, i ? '#F2B33D' : '#FFF1D2', a * (i ? .2 - i * .032 : .8), i ? 8 * fat : 2.4); }
    g.globalAlpha = 1; g.drawImage(haze, 0, 0, W, H);
    // The edges of the buildings it is passing right now.
    for (let i = 0; i < 3; i++) { const from = r - .2 - i * PD * .1, to = i ? from + PD * .1 : r + .25; g.save(); g.beginPath(); let any = 0; for (const b of boxes) if (!b.flat && b.near > from && b.near <= to) { any = 1; b.hull.forEach((p, j) => (j ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.closePath(); } if (any) { g.clip(); g.globalAlpha = clamp(a * [1, .55, .24][i]); g.drawImage(edges, 0, 0, W, H); } g.restore(); }
  }
  // The way from a phone to the front door, staying on the streets.
  function route(p) {
    const door = PD - .5, side = Math.sign(p.gx) || 1, onAvenue = Math.abs(p.gx - Math.floor(p.gx) - .5) < .11 && Math.abs(p.gd - Math.floor(p.gd) - .5) > .11, turn = p.gd < door ? side * .5 : side * 1.5;
    const pts = onAvenue ? [[p.gx, p.gd], [p.gx, door], [0, door]] : [[p.gx, p.gd], [Math.abs(p.gx) < Math.abs(turn) ? p.gx : turn, p.gd], [Math.abs(p.gx) < Math.abs(turn) ? p.gx : turn, door], [0, door]];
    const legs = pts.slice(1).map((b, i) => Math.hypot(b[0] - pts[i][0], b[1] - pts[i][1])); return { pts, legs, len: legs.reduce((a, b) => a + b, 0) };
  }
  const along = (r, q) => { let i = 0; while (i < r.legs.length - 1 && q > r.legs[i]) q -= r.legs[i++]; const k = r.legs[i] ? clamp(q / r.legs[i]) : 1, a = r.pts[i], b = r.pts[i + 1]; return [mix(a[0], b[0], k), mix(a[1], b[1], k)]; };
  function frame(now) {
    raf = requestAnimationFrame(frame); if (!W) return size();
    const go = t0 ? (now - t0) / 1000 : -1, s = go - CHARGE, sent = t0 > 0, waving = !calm && s > 0 && s < 4.2, T = calm ? 0 : now;
    g.setTransform(R, 0, 0, R, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    // Night, then the lit town inside the wave, then the lit town everywhere.
    const whole = calm ? clamp(go / .5) : clamp((s - 2.3) / 1.1);
    if (!sent || whole < 1) g.drawImage(night, 0, 0, W, H);
    if (sent && whole > 0) { g.globalAlpha = whole; g.drawImage(lit, 0, 0, W, H); g.globalAlpha = 1; }
    if (waving && whole < 1) { g.save(); circle(g, reach(s) * .985); g.clip(); g.drawImage(lit, 0, 0, W, H); g.restore(); }
    g.globalCompositeOperation = 'lighter';
    const [px, py] = P(0, PD - .42), charge = !calm && sent && s < 0 ? clamp(go / CHARGE) : 0, kick = calm || s < 0 ? 0 : Math.max(0, 1 - s / 1.5) ** 1.6, after = sent && (calm || s > 0) ? 1 : 0; hit *= .94;
    const breathe = .5 + .5 * Math.sin(T / 900);
    // The beam, standing behind the name.
    const bw = u * (2.1 + kick * 5.5 + charge * .4), by = py - u * .55, bh = by + H * .02; g.globalAlpha = clamp(.4 + breathe * .08 + charge * .3 + kick * .6 + after * .06); g.drawImage(BEAM, px - bw / 2, by - bh, bw, bh);
    // Cars.
    for (const c of cars) { c.at += calm ? 0 : c.dir * c.v / 60 / (c.l.b - c.l.a); if (c.at > 1) c.at = 0; if (c.at < 0) c.at = .999; if (!c.l.see[Math.floor(c.at * 60)]) continue; const v = mix(c.l.a, c.l.b, c.at), side = c.dir * .045, d = c.l.way ? v : c.l.c + side, p = c.l.way ? P(c.l.c + side, v) : P(v, d), z = f / d; dot(c.l.way && c.dir > 0 ? RED : LAMP, p[0], p[1], Math.max(2.2, z * .055), .85); }
    // Lights running up the avenue from the button; on send they rush in and set it off.
    const from = PD * .4, run = PD - .5 - from;
    if (!sent && !calm) for (let i = 0; i < 9; i++) { const k = (T / 3400 + i / 9) % 1, d = from + run * k; for (const x of [-.5, .5]) { const p = P(x, d); dot(RED, p[0], p[1], f / d * .085, Math.sin(k * Math.PI) * .8); } }
    if (after && !calm) for (let i = 0; i < 18; i++) { const k = (T / 4200 + i / 18) % 1, a = Math.sin(k * Math.PI) * clamp(s - 1.2) * .9; if (a <= 0) continue; const lane = i % 3, x = lane === 2 ? 0 : (lane ? .5 : -.5), d = from + run * k; if (lane < 2) { const p = P(x, d); dot(GOLD, p[0], p[1], f / d * .1, a); } else for (const m of [-1, 1]) { const p = P(m * PD * .75 * (1 - k), PD - .5); dot(GOLD, p[0], p[1], u * .1, a); } }
    if (charge) {
      const k = charge ** 1.5; for (let i = 0; i < 16; i++) { const d = from + run * clamp(k * 1.25 - i * .022), p = P(0, d), z = f / d; dot(i < 3 ? SWARM : SRED, p[0], p[1], z * (.42 - i * .018), .75 - i * .04); }
      circle(g, 3.4 * (1 - k) + .5); lines(g, '#FFE3A8', charge, 2.5); circle(g, 5.4 * (1 - k) + .5); lines(g, '#FF5A4E', charge * .8, 5);
      dot(SWARM, px, py - u * .2, u * (.4 + k * 1.3), k);
    }
    if (!sent && !calm) for (const o of [0, .5]) { const k = (T / 4200 + o) % 1; circle(g, 1.25 + k * 2.6); lines(g, '#FF5A4E', (1 - k) ** 1.5 * clamp(k * 6) * .6, 1.8); }
    if (waving) shock(s);
    if (kick) { dot(SWARM, px, py - u * .2, u * (1 + (1 - kick) * 3.4), kick); dot(SRED, px, py - u * .2, u * (3 + (1 - kick) * 3), kick * .8); }
    if (kick) { const [sx, sy] = P(0, PD - .42, .72); g.globalCompositeOperation = 'source-over'; g.globalAlpha = clamp(kick * 1.5) * .8; g.drawImage(SDARK, sx - u * 1.9, sy - u * 1.6, u * 3.8, u * 2.3); g.globalCompositeOperation = 'lighter'; }
    dot(after ? SGOLD : SRED, px, py, u * (1.5 + breathe * .12 + hit * .8), .3 + hit * .6);
    if (hit > .03) { circle(g, 1.1 + (1 - hit) * 1.1); lines(g, '#FFE3A8', hit, 2); }
    // Phones: small and red, then gold, each with a flash as it buzzes.
    for (const p of phones) {
      const age = !sent ? -1 : calm ? go > .2 ? 9 : -1 : s - p.t, big = p.z > 17;
      if (age < 0) { const a = .72 + .28 * Math.sin(T / 800 + p.p); if (big) dot(PH0, p.x, p.y, p.z * .5, a); else dot(RED, p.x, p.y, p.z * .5, a * .95); continue; }
      const hot = clamp(1 - age / 1.2), wob = hot > .35 && big ? Math.sin(age * 70) * 1.6 * hot : 0, tw = .8 + .2 * Math.sin(T / 1100 + p.p);
      if (big) dot(PH1, p.x + wob, p.y, p.z * (.56 + hot * .3), tw + hot); else dot(GOLD, p.x, p.y, p.z * (.56 + hot * .75), tw + hot);
      if (!hot) continue;
      const up = p.z * (1.4 + (1 - hot) * 4.6), w = Math.max(3, p.z * .22); g.globalAlpha = hot; g.drawImage(STREAK, p.x - w / 2, p.y - up, w, up);
      if (big) dot(BUZZ, p.x, p.y, p.z * (.4 + (1 - hot) * 1.1), hot * hot * .45);
    }
    g.globalCompositeOperation = 'source-over';
    if (s > 0 && !calm && s < 8) for (const b of bubbles) { const age = s - b.t - .05; if (age < 0 || age > 2.8) continue; const k = clamp(age / .28), pop = k < 1 ? 1 + 2.2 * (k - 1) ** 3 + 1.2 * (k - 1) ** 2 : 1, w = 148 * b.s * pop, hh = 68 * b.s * pop; g.globalAlpha = clamp((2.8 - age) / .5) * clamp(k * 3); g.drawImage(BUBBLE, b.x - w / 2, b.y - hh - 4 - clamp(age / 2.8) * 7, w, hh); }
    // Then some of them head over, along the streets.
    if (s > 1.3 && arrived + runners.length < most && now > due) { due = now + 480 + Math.random() * 520; const near = arrived + runners.length < 2, c = phones.filter((p) => p.off > (near ? 1.7 : 2.4) && p.off < (near ? 3.4 : PD * .75) && (tall || p.x > W * .06 && p.x < W * .63)), p = c[Math.floor(Math.random() * c.length)] || phones[0]; if (p) { const r = route(p); runners.push({ ...r, t: now, ms: clamp(700 + r.len * 330, 1300, 3400) }); } }
    g.globalCompositeOperation = 'lighter';
    for (let i = runners.length - 1; i >= 0; i--) { const r = runners[i], k = (now - r.t) / r.ms; if (k >= 1) { runners.splice(i, 1); arrived++; hit = 1; onArrive(); continue; } if (calm) continue; const at = r.len * k * (.55 + .45 * k); for (let j = 13; j >= 0; j--) { const q = along(r, Math.max(0, at - j * .1)), p = P(q[0], q[1]), z = f / q[1]; dot(GOLD, p[0], p[1], z * (.17 - j * .008), 1 - j * .068); if (!j) { dot(GOLD, p[0], p[1], z * .24, 1); dot(SGOLD, p[0], p[1], z * .5, .7); } } }
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  }
  addEventListener('resize', () => { W = 0; });
  return {
    start() { W = 0; if (!raf) raf = requestAnimationFrame(frame); }, stop() { cancelAnimationFrame(raf); raf = 0; },
    send() { t0 = performance.now(); runners.length = 0; due = 0; arrived = 0; hit = 0; }, reset() { t0 = 0; runners.length = 0; hit = 0; },
  };
};
