/* ======================== SCULPT: 2D parts -> puffy height map, colour and "never cracks" mask ======================== */
const N = 384, TAU = Math.PI * 2; // N: working resolution; thumbnails use smaller maps
const pad = Object.assign(document.createElement("canvas"), { width: N, height: N }).getContext("2d", { willReadFrequently: true });
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const shade = (hex, k) => "#" + rgb(hex).map((v) => Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k).toString(16).padStart(2, "0")).join("");
const newMaps = (n = N) => ({ n, h: new Float32Array(n * n), rgbt: new Uint8ClampedArray(n * n * 4), cover: new Float32Array(n * n) });
const copyMaps = (m) => ({ n: m.n, h: m.h.slice(), rgbt: m.rgbt.slice(), cover: m.cover.slice() });

/** Squared distance to the nearest zero, one line at a time (Felzenszwalb). */
function edtLine(f, n, out, v, z) {
  let k = 0; v[0] = 0; z[0] = -1e9; z[1] = 1e9;
  for (let q = 1; q < n; q++) {
    let s = (f[q] + q * q - f[v[k]] - v[k] * v[k]) / (2 * (q - v[k]));
    while (s <= z[k]) { k--; s = (f[q] + q * q - f[v[k]] - v[k] * v[k]) / (2 * (q - v[k])); }
    v[++k] = q; z[k] = s; z[k + 1] = 1e9;
  }
  for (let q = 0, j = 0; q < n; q++) { while (z[j + 1] < q) j++; out[q] = (q - v[j]) ** 2 + f[v[j]]; }
}
function distances(alpha, w, h) {
  const size = Math.max(w, h), g = Float32Array.from(alpha, (a) => (a > .5 ? 1e6 : 0));
  const f = new Float32Array(size), o = new Float32Array(size), v = new Int32Array(size), z = new Float32Array(size + 1);
  for (let x = 0; x < w; x++) { for (let y = 0; y < h; y++) f[y] = g[y * w + x]; edtLine(f, h, o, v, z); for (let y = 0; y < h; y++) g[y * w + x] = o[y]; }
  for (let y = 0; y < h; y++) { edtLine(g.subarray(y * w, y * w + w), w, o, v, z); for (let x = 0; x < w; x++) g[y * w + x] = Math.sqrt(o[x]); }
  return g;
}
function blur(a, w, h, r) {
  const run = (len, stride, start) => {
    const line = new Float32Array(len); let sum = 0;
    for (let i = 0; i < len; i++) line[i] = a[start + i * stride];
    for (let i = -r; i <= r; i++) sum += line[Math.min(len - 1, Math.max(0, i))];
    for (let i = 0; i < len; i++) { a[start + i * stride] = sum / (2 * r + 1); sum += line[Math.min(len - 1, i + r + 1)] - line[Math.max(0, i - r)]; }
  };
  for (let y = 0; y < h; y++) run(w, 1, y * w);
  for (let x = 0; x < w; x++) run(h, w, x);
}
/** The part of the pad that has paint on it, plus a margin: a small tuft must not cost a full-size distance field. */
function extent(n, [bx, by, half], margin) {
  const px = (v) => Math.max(0, Math.min(n, Math.round((v + 1) * n / 2))), x0 = px(bx - half), y0 = px(by - half), w = px(bx + half) - x0, t = px(by + half) - y0;
  if (w < 2 || t < 2) return [0, 0, 0, 0];
  const d = pad.getImageData(x0, y0, w, t).data; let l = w, r = -1, u = t, b = -1;
  for (let y = 0, i = 3; y < t; y++) for (let x = 0; x < w; x++, i += 4) if (d[i]) { if (x < l) l = x; if (x > r) r = x; if (y < u) u = y; b = y; }
  if (r < 0) return [0, 0, 0, 0];
  l = Math.max(0, l - margin); u = Math.max(0, u - margin); r = Math.min(w - 1, r + margin); b = Math.min(t - 1, b + margin);
  return [x0 + l, y0 + u, r - l + 1, b - u + 1];
}
/** Smooth noise, -1..1: the unevenness fingers leave behind. Fixed, so a squishy looks the same every time it is sculpted. */
const knob = (x, y) => { const k = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return (k - Math.floor(k)) * 2 - 1; };
function lump(x, y) {
  const i = Math.floor(x), j = Math.floor(y), e = (t) => t * t * (3 - 2 * t), u = e(x - i), v = e(y - j), row = (q) => knob(i, q) + (knob(i + 1, q) - knob(i, q)) * u;
  return row(j) + (row(j + 1) - row(j)) * v;
}
/**
 * Press one piece of clay onto the maps.
 * color null = dent only. o: r round-off radius, h height, soft blur px, keep = share of the height below that stays,
 * hand = how far fingers push the edge off its true line, top = rides on the shell instead of cracking, crumb = towel texture, tint = colour only, box = [x, y, half size].
 */
function press(m, color, draw, o = {}) {
  const n = m.n, k0 = n / N, { r = .1, h = .06, soft = 2, keep = 1, top = 0, crumb = 0, tint = 0, hand = 0 } = o, box = o.box ? [o.box[0] * fit[0], o.box[1] * fit[0] + fit[1], o.box[2] * fit[0]] : [0, 0, 1];
  pad.setTransform(1, 0, 0, 1, 0, 0); pad.clearRect(0, 0, n, n); pad.setTransform(n / 2 * fit[0], 0, 0, n / 2 * fit[0], n / 2, n / 2 * (1 + fit[1]));
  pad.fillStyle = pad.strokeStyle = "#fff"; pad.lineCap = pad.lineJoin = "round"; pad.filter = "none"; draw(pad);
  const [x0, y0, w, t] = extent(n, box, Math.ceil(hand * n * .32 + (tint * 3 + soft * 2) * k0) + 2); if (w < 2 || t < 2) return;
  const img = pad.getImageData(x0, y0, w, t).data, a = new Float32Array(w * t);
  const wob = hand * n * .32, at = (x, y) => img[(Math.max(0, Math.min(t - 1, y)) * w + Math.max(0, Math.min(w - 1, x))) * 4 + 3] / 255;
  for (let y = 0; y < t; y++) for (let x = 0; x < w; x++) {
    if (!wob) { a[y * w + x] = at(x, y); continue; }
    const u = (x + x0) / n * 5.5, v = (y + y0) / n * 5.5, sx = x + wob * lump(u, v + 40), sy = y + wob * lump(u + 40, v), i = Math.floor(sx), j = Math.floor(sy), p = sx - i, q = sy - j;
    a[y * w + x] = (at(i, j) * (1 - p) + at(i + 1, j) * p) * (1 - q) + (at(i, j + 1) * (1 - p) + at(i + 1, j + 1) * p) * q;
  }
  if (tint) blur(a, w, t, Math.max(1, Math.round(tint * k0)));
  const p = tint ? a : distances(a, w, t), R = r * n / 2, c = color && rgb(color);
  if (!tint) { for (let i = 0; i < p.length; i++) { const k = 1 - Math.min(1, p[i] / R); p[i] = h * Math.sqrt(1 - k * k); } const s = Math.round(soft * k0); blur(p, w, t, s); blur(p, w, t, s); }
  for (let y = 0; y < t; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x, j = (y + y0) * n + x + x0, k = a[i];
    if (k < .004) continue;
    if (c) for (let q = 0; q < 3; q++) m.rgbt[j * 4 + q] = m.cover[j] < .01 ? c[q] : m.rgbt[j * 4 + q] + (c[q] - m.rgbt[j * 4 + q]) * k * (tint ? .55 : 1);
    if (tint) continue;
    if (!c) { m.h[j] = Math.max(.03, m.h[j] - p[i]); continue; }
    m.h[j] += (m.h[j] * keep + p[i] + crumb * p[i] * (Math.random() - .6) - m.h[j]) * k;
    m.rgbt[j * 4 + 3] += (top * 255 - m.rgbt[j * 4 + 3]) * k;
    m.cover[j] = Math.max(m.cover[j], k);
  }
}

/** Swell the whole body from the inside, so it reads as a fat blob and not as a cut-out. */
function swell(m, amount) {
  const soft = m.cover.slice(), r = Math.round(m.n * .075);
  for (let i = 0; i < 3; i++) blur(soft, m.n, m.n, r);
  for (let i = 0; i < soft.length; i++) m.h[i] += m.cover[i] * amount * Math.max(0, soft[i] - .3) ** .8;
}

/** Thumb marks: broad shallow dents and a fine grain, on the body only. */
function mould(m, amount) {
  const n = m.n;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const i = y * n + x, u = x / n, v = y / n; if (m.cover[i] < .01 || m.rgbt[i * 4 + 3] > 128) continue;
    m.h[i] = Math.max(.02, m.h[i] + amount * (lump(u * 6.5 + 3, v * 6.5) * .024 + lump(u * 15, v * 15 + 9) * .008) * Math.min(1, m.h[i] * 5));
  }
}

/* ---- small drawing vocabulary ---- */
const dot = (x, y, r, ry = r, a = 0) => (c) => { c.beginPath(); c.ellipse(x, y, r, ry, a, 0, TAU); c.fill(); };
const line = (w, ...pts) => (c) => { c.lineWidth = w; c.beginPath(); c.moveTo(...pts[0]); pts.slice(1).forEach((p) => p.length > 2 ? c.quadraticCurveTo(...p) : c.lineTo(...p)); c.stroke(); };
const starPath = (x, y, R, k = .55, round = .3, a = 0) => (c) => {
  c.beginPath();
  for (let i = 0; i < 10; i++) { const q = a - Math.PI / 2 + i * Math.PI / 5, s = R * (1 - round) * (i % 2 ? k : 1); c.lineTo(x + Math.cos(q) * s, y + Math.sin(q) * s); }
  c.closePath(); c.lineWidth = R * round * 2; c.fill(); c.stroke();
};
const both = (...fs) => (c) => fs.forEach((f) => f(c));
/** Cream from a star nozzle: a fan of soft ridges from [x, y], each one a separate squeeze. */
const pipe = (m, color, x, y, w, h, count, o = {}) => {
  for (let q = 0; q < count; q++) {
    const i = q % 2 ? count - 1 - (q >> 1) : q >> 1, t = count > 1 ? i / (count - 1) * 2 - 1 : 0, ex = x + t * w, ey = y + h * (1 - .28 * t * t), k = .92 + .16 * Math.abs(lump(q * 3.7, x * 9 + y * 5)); // outside in: the middle ridge lies on top
    press(m, color, line(w / count * 2.5 * k, [x + t * w * .22, y], [x + t * w * .5 + .03, y + h * .55, ex, ey]), { r: w / count * 1.5, h: .15, soft: 1.5, keep: .62, hand: .012, box: [x + t * w * .6, y + h * .5, Math.max(h, w * .8) * .5 + w / count * 2], ...o });
  }
};
const bead = (m, color, list, r = .026) => list.forEach(([x, y]) => press(m, color, dot(x, y, r), { r, h: r * 1.5, soft: 1, top: 1, box: [x, y, r * 2.5] }));
const slab = (x, y, w, h, r, a = 0) => (c) => { c.save(); c.translate(x, y); c.rotate(a); c.beginPath(); c.roundRect(-w / 2, -h / 2, w, h, r); c.fill(); c.restore(); };

/* ---- bodies: each one says how it is built and where a face, a hat and decorations belong ---- */
const ICING = "#f8f3e8", RED = "#b3242b", LEAF = "#2f6b3f";
const SKIN = "#fbe3ca";
const BODY = {
  star: { wear: ["gold", "jam"], face: [0, .1, 1], head: [-.04, -.42, 1.04], slots: [[-.55, -.08], [.6, -.02], [-.36, .56], [.36, .56], [0, .5], [.3, -.12]], build(m, c) {
    press(m, c, starPath(0, .13, .9, .6, .24), { r: .5, h: .5, soft: 6, hand: .02 });
  } },
  tree: { wear: ["pine", "honey"], face: [0, .3, .8], head: [0, -.6, .6], slots: [[-.36, .56], [.3, .06], [-.26, .02], [.14, -.27], [.4, .6], [-.12, -.27], [.02, .62]], build(m, c, head) {
    press(m, "#8a5a3a", slab(0, .84, .3, .18, .07), { r: .12, h: .2, soft: 3, hand: .02 });
    [[.3, .72, .5, 9], [.02, .58, .44, 8], [-.26, .42, .4, 7], [-.52, .26, .32, 5]].forEach(([y, w, h, count]) => { // four skirts, wide to narrow
      press(m, c, (k) => { k.beginPath(); k.moveTo(-w * .25, y); k.lineTo(w * .25, y); k.lineTo(w * .86, y + h * .68); k.quadraticCurveTo(0, y + h * .98, -w * .86, y + h * .68); k.closePath(); k.lineWidth = .08; k.fill(); k.stroke(); }, { r: .2, h: .2, soft: 3, keep: .3 });
      pipe(m, c, 0, y, w, h * .86, count);
    });
    bead(m, RED, [[-.5, .5], [.52, .52], [-.2, .72], [.36, .24], [-.36, .2], [.2, -.06], [-.22, -.12], [.08, -.36]]); bead(m, ICING, [[-.62, .62], [.2, .74], [.62, .64], [-.44, .3], [.44, .14], [-.1, -.02], [.24, -.2], [-.13, -.4]], .02);
    if (head === "none") press(m, RED, starPath(0, -.66, .16, .55, .24), { r: .1, h: .22, soft: 2, top: 1 });
  } },
  ginger: { wear: ["ginger", "cream"], fit: [.88, .14], face: [0, -.46, .92], head: [0, -.79, .74], slots: [[0, .16], [0, .36], [-.44, .02], [.44, .02], [-.26, .62], [.26, .62]], build(m, c) {
    press(m, c, both(dot(0, -.46, .39, .36), line(.34, [-.62, .04], [0, -.04], [.62, .04]), line(.48, [0, .05], [0, .32]), line(.38, [0, .3], [-.32, .74]), line(.38, [0, .3], [.32, .74])), { r: .2, h: .32, soft: 5, hand: .022 });
    for (const s of [-1, 1]) { // icing is a round bead that stands up
      press(m, ICING, line(.052, [s * .66, -.12], [s * .56, -.05], [s * .66, .02], [s * .56, .1], [s * .65, .18]), { r: .03, h: .06, soft: 1, hand: .008 });
      press(m, ICING, line(.052, [s * .52, .72], [s * .44, .64], [s * .37, .74], [s * .28, .68], [s * .22, .79], [s * .14, .76]), { r: .03, h: .06, soft: 1, hand: .008 });
      press(m, RED, (k) => { k.beginPath(); k.moveTo(s * .02, -.08); k.lineTo(s * .13, -.14); k.lineTo(s * .13, 0); k.closePath(); k.lineWidth = .035; k.fill(); k.stroke(); }, { r: .06, h: .1, soft: 1 });
    }
    press(m, RED, dot(0, -.075, .036), { r: .04, h: .12, soft: 1 });
  } },
  snowman: { wear: ["snow", "blueberry"], fit: [.9, .1], face: [0, -.38, .86], head: [0, -.68, .72], slots: [[-.24, .34], [-.3, .58], [-.42, .4], [.42, .5], [-.12, .7], [.44, .28]], build(m, c) {
    press(m, c, dot(0, .38, .64, .53), { r: .5, h: .44, soft: 6, hand: .03 });
    press(m, c, dot(0, -.36, .45, .38), { r: .36, h: .4, soft: 5, keep: .15, hand: .025 });
    press(m, "#e07a24", dot(0, -.41, .044, .036), { r: .05, h: .1, soft: 1 });
    const wool = (draw, ribs) => { press(m, RED, draw, { r: .09, h: .14, soft: 2, keep: .7, hand: .012 }); ribs.forEach((q) => press(m, null, line(.012, ...q), { r: .012, h: .028, soft: 1 })); };
    wool(line(.15, [.27, .02], [.3, .46]), [-.05, -.018, .014, .046].map((d) => [[.285 + d, .06], [.3 + d, .52]])); // the tail, then the loop over it
    wool(line(.17, [-.42, -.06], [0, .1, .42, -.06]), [-.045, 0, .045].map((d) => [[-.46, -.06 + d], [0, .1 + d, .46, -.06 + d]]));
    bead(m, "#2b2320", [[0, .3], [0, .48]], .03);
  } },
  mug: { wear: ["cranberry", "cream"], face: [-.1, .26, .95], head: [-.12, -.6, .66], slots: [[-.46, .6], [.22, .6], [-.12, .62], [-.5, .06], [.26, .02], [-.29, .7]], build(m, c) {
    press(m, c, line(.15, [.38, .08], [.84, .02, .8, .34], [.76, .58, .38, .52]), { r: .1, h: .2, soft: 3, hand: .02 });
    press(m, c, (k) => { k.beginPath(); k.moveTo(-.62, -.16); k.lineTo(.42, -.16); k.lineTo(.36, .72); k.quadraticCurveTo(-.1, .84, -.56, .72); k.closePath(); k.lineWidth = .14; k.fill(); k.stroke(); }, { r: .4, h: .42, soft: 6, hand: .022 });
    press(m, ICING, slab(-.1, -.22, 1.12, .2, .1), { r: .14, h: .22, soft: 3, keep: .4, hand: .03 });
    pipe(m, ICING, -.1, -.5, .52, .34, 9, { h: .13 }); pipe(m, ICING, -.1, -.66, .32, .28, 6, { h: .13 }); // two turns of whipped cream
    bead(m, RED, [[-.4, -.26], [.02, -.34], [.3, -.24]], .024); bead(m, LEAF, [[-.2, -.22], [.16, -.2], [-.28, -.42], [.14, -.46]], .02);
  } },
  bauble: { wear: ["rose", "mint"], face: [0, .2, 1.05], head: [0, -.5, .74], slots: [[-.46, -.1], [.46, -.1], [0, .7], [-.4, .5], [.4, .5], [0, -.3]], build(m, c, head) {
    if (head !== "santa") press(m, "#b98a35", both(slab(0, -.58, .3, .2, .05), line(.05, [-.07, -.68], [-.1, -.84, 0, -.84], [.1, -.84, .07, -.68])), { r: .07, h: .2, soft: 2, hand: .01 });
    press(m, c, dot(0, .18, .72, .7), { r: .62, h: .5, soft: 7, hand: .026 });
    for (const y of [-.13, .5]) for (let i = 0; i < 17; i++) { const t = (i - 8) / 8.6, x = t * .66, w = y + (1 - t * t) * .13; press(m, ICING, line(.05, [x - .022, w + .022], [x + .022, w - .022]), { r: .03, h: .055, soft: 1, box: [x, w, .09] }); } // rope of icing
  } },
  /* The three Linger avatars. Outlines and faces follow the original artwork: do not "improve" them. face = [x, y, size, how far the right eye climbs, eye size] */
  sharp: { wear: ["ink", "honey"], look: "calm", skin: true, fit: [.88, .1], face: [.315, .235, .88, -.07, 1.2], head: [.1, -.84, .5], slots: [[-.43, .16], [-.46, .5], [.12, .68], [-.16, .6], [.4, .6], [.02, .04]], build(m, c) {
    press(m, c, both(slab(-.32, -.32, .2, 1.02, .06, .145), slab(.015, -.38, .2, 1.02, .06, .13), slab(-.155, -.535, .92, .2, .06, -.235), slab(-.2, -.215, .92, .2, .06, -.235)), { r: .1, h: .3, soft: 3 });
    press(m, c, dot(.02, .4, .63, .56, -.2), { r: .5, h: .5, soft: 5, keep: 0 });
    press(m, SKIN, dot(.17, .4, .56, .43, -.42), { r: .16, h: .05, soft: 2 });
  } },
  phones: { wear: ["ink", "jam"], look: "calm", skin: true, fit: [.92, .07], face: [.13, .3, .88, -.035, 1.04], head: [.2, -.74, .5], slots: [[-.36, .02], [-.4, .62], [.1, .66], [-.1, .6], [.34, .62], [.2, -.6]], build(m, c) {
    press(m, SKIN, line(.105, [-.52, .1], [-.46, -.36, 0, -.36], [.46, -.36, .52, .1]), { r: .06, h: .2, soft: 2 });
    press(m, c, dot(0, .33, .59, .55), { r: .5, h: .48, soft: 6, keep: 0 });
    press(m, c, both(line(.12, [.015, -.16], [.015, -.6]), dot(.18, -.6, .225, .205, -.1)), { r: .18, h: .3, soft: 3, keep: .5 });
    press(m, SKIN, dot(.12, .43, .43, .37), { r: .16, h: .05, soft: 2 });
    press(m, SKIN, both(dot(-.57, .24, .165, .24), dot(.57, .24, .14, .23)), { r: .15, h: .2, soft: 3, keep: .7 });
  } },
  bass: { wear: ["milk", "jam"], look: "grin", fit: [.94, .06], face: [.025, .207, 1.3, -.065, .82], head: [-.06, -.82, .5], slots: [[-.36, .3], [.4, .42], [-.2, .62], [.2, .64], [.02, .7], [.14, -.2]], build(m, c) {
    press(m, c, both(line(.21, [.12, .1], [.29, -.12, .21, -.42], [.13, -.77, -.12, -.76], [-.42, -.75, -.48, -.48]), dot(-.38, -.42, .2, .18), dot(0, .41, .56, .49),
      (k) => { k.beginPath(); k.moveTo(-.44, .16); k.quadraticCurveTo(.02, .02, .16, -.2); k.lineTo(.3, -.2); k.quadraticCurveTo(.36, .04, .5, .22); k.lineTo(.3, .5); k.lineTo(-.3, .5); k.closePath(); k.fill(); }), { r: .42, h: .5, soft: 5 }); // head and clef in one piece
    press(m, c, both(dot(.46, -.56, .1), dot(.47, -.3, .106)), { r: .1, h: .24, soft: 2 });
  } },
};

// A tall body is scaled down to leave room for its hat; its anchors move with it.
let fit = [1, 0];
for (const b of Object.values(BODY)) if (b.fit) {
  const [k, dy] = b.fit, move = ([x, y, s, rise, ...more]) => [x * k, y * k + dy, ...(s ? [s * k] : []), ...(rise ? [rise * k] : []), ...more];
  Object.assign(b, { face: move(b.face), head: move(b.head), slots: b.slots.map(move) });
}

/* ---- faces, hats and decorations ride on the shell, so the little one keeps its face to the end ---- */
/** Real squishies have tiny faces: two beads set into the clay, a thin line, a dusting of blush. */
function pressFace(m, kind, [x, y, s0, rise = 0, big = 1], INK = "#2b1a17") {
  const s = s0 * .8, p = (color, draw, o) => press(m, color, (c) => { c.translate(x, y); c.scale(s, s); draw(c); }, { top: 1, r: .03 * s, h: .012, soft: 1, box: [x, y, .56 * s], ...o });
  const eye = (k) => p(INK, dot(k * .17, -.02, .036, .038), { r: .036 * s, h: .05 });
  const thin = (...pts) => p(INK, line(.022, ...pts)), smile = (w = .055, d = .06) => thin([-w, .07], [0, .07 + d, w, .07]);
  const arrow = (k) => thin([k * .21, -.06], [k * .13, -.018], [k * .21, .024]); // > <
  const oval = (k) => p(INK, dot(k * .17, -.02 + k * rise / 2 / s, .046 * big, .08 * big), { r: .04 * s, h: .02 }); // the avatars' own eyes: upright, the right one a little higher
  if (kind !== "calm" && kind !== "grin") for (const k of [-1, 1]) p("#e8837a", dot(k * .29, .06, .055, .042), { tint: 9 });
  const LOOK = {
    calm() { oval(-1); oval(1); },
    grin() { oval(-1); oval(1); p(INK, (c) => { c.beginPath(); c.moveTo(-.066, .085); c.quadraticCurveTo(0, .085, .066, .07); c.quadraticCurveTo(.07, .18, .008, .182); c.quadraticCurveTo(-.056, .18, -.066, .085); c.closePath(); c.fill(); }, { r: .04 * s, h: .02 }); },
    happy() { eye(-1); eye(1); smile(); },
    cat() { arrow(-1); arrow(1); thin([-.07, .065], [-.035, .115, 0, .072], [.035, .115, .07, .065]); },
    sleepy() { for (const k of [-1, 1]) thin([k * .17 - .05, -.03], [k * .17, .02, k * .17 + .05, -.03]); smile(.03, .035); },
    wow() { eye(-1); eye(1); p(INK, dot(0, .1, .026, .034)); },
    grumpy() { for (const k of [-1, 1]) { eye(k); thin([k * .22, -.105], [k * .12, -.075]); } thin([-.05, .115], [0, .065, .05, .115]); },
    wink() { eye(-1); arrow(1); smile(); },
  };
  LOOK[kind]();
}
function pressHat(m, kind, [x, y, s]) {
  const p = (color, draw, o) => press(m, color, (c) => { c.translate(x, y); c.scale(s, s); draw(c); }, { top: 1, keep: .15, ...o });
  const HEAD_ = {
    santa() {
      p(RED, (c) => { c.beginPath(); c.moveTo(-.3, .02); c.quadraticCurveTo(-.22, -.3, .02, -.38); c.quadraticCurveTo(.36, -.42, .43, .1); c.lineTo(.36, .1); c.quadraticCurveTo(.26, -.06, .3, .02); c.closePath(); c.lineWidth = .06; c.fill(); c.stroke(); }, { r: .22, h: .28, soft: 3, hand: .02 });
      p(null, line(.02, [.02, -.3], [.2, -.24, .25, -.08]), { r: .03, h: .05, soft: 2 }); // the fold where it flops over
      const tuft = (x, y, r) => p(ICING, dot(x, y, r, r * .9), { r: r * s, h: .12, soft: 1, keep: .75, crumb: .12, hand: .02 });
      p(ICING, slab(0, .05, .74, .15, .07), { r: .09, h: .16, soft: 2, hand: .03 });
      for (let i = 0; i < 20; i++) tuft(-.34 + .68 * (i % 10) / 9, .015 + .07 * (i > 9) + .012 * knob(i, 2), .06 + .012 * knob(i, 5));
      for (let i = 0; i < 7; i++) tuft(.43 + .055 * Math.cos(i * 1.05), .16 + .055 * Math.sin(i * 1.05), .066);
    },
    bow() { // soft ribbon: two loops with a crease, two tails, a knot
      for (const k of [-1, 1]) p(LEAF, line(.1, [k * .03, .02], [k * .1, .1, k * .17, .17]), { r: .06, h: .12, soft: 1, hand: .01 });
      for (const k of [-1, 1]) {
        p(LEAF, (c) => { c.beginPath(); c.moveTo(k * .03, -.01); c.quadraticCurveTo(k * .16, -.2, k * .29, -.12); c.quadraticCurveTo(k * .33, 0, k * .27, .08); c.quadraticCurveTo(k * .14, .08, k * .03, .01); c.closePath(); c.lineWidth = .05; c.fill(); c.stroke(); }, { r: .1, h: .19, soft: 2, hand: .012 });
        p(null, line(.022, [k * .07, -.01], [k * .15, -.04, k * .22, -.03]), { r: .03, h: .06, soft: 1 });
      }
      p(LEAF, slab(0, 0, .11, .13, .045), { r: .07, h: .2, soft: 1 });
    },
    antlers() {
      for (const k of [-1, 1]) p("#4d3227", both(line(.1, [k * .15, .06], [k * .18, -.14, k * .32, -.3]), line(.085, [k * .19, -.08], [k * .38, -.12]), line(.08, [k * .23, -.17], [k * .17, -.32])), { r: .06, h: .18, soft: 2, hand: .02 });
    },
    none() {},
  };
  HEAD_[kind]();
}
function pressTop(m, [kind, x, y], s = 1) {
  const p = (color, draw, o) => press(m, color, (c) => { c.translate(x, y); c.scale(s, s); draw(c); }, { top: 1, soft: 1, box: [x, y, .17 * s], ...o, r: (o?.r ?? .05) * s, h: (o?.h ?? .07) * s });
  const TOP = {
    star() { p(ICING, starPath(0, 0, .15, .6, .3, x * .5), { r: .04, h: .04 }); p("#e8b53a", starPath(0, 0, .11, .6, .3, x * .5), { r: .06 }); }, // iced edge: gold stays visible on gold
    berry() { p(RED, dot(0, 0, .046)); },
    button() { p(ICING, dot(0, 0, .058), { r: .03, h: .03 }); p("#c98f2e", dot(0, 0, .036)); },
    holly() {
      for (const k of [-1, 1]) p(LEAF, dot(k * .07, .012, .08, .04, k * -.35), { r: .035, h: .05 });
      for (const [a, b] of [[-.025, -.03], [.028, -.026], [0, .016]]) p(RED, dot(a, b, .029), { r: .03, h: .05 });
    },
    candy() {
      const cane = line(.05, [.03, .12], [.03, -.05], [.03, -.12, -.03, -.12], [-.08, -.12, -.075, -.05]);
      p("#fbf4e8", cane, { r: .028, h: .06 });
      p(RED, (c) => { cane(c); c.globalCompositeOperation = "source-in"; c.lineWidth = .02; c.beginPath(); for (let i = -4; i < 5; i++) { c.moveTo(-.16, i * .05 + .04); c.lineTo(.16, i * .05 - .06); } c.stroke(); c.globalCompositeOperation = "source-over"; }, { r: .03, h: .004 });
    },
    snow() { p("#fdfbf6", (c) => { for (let i = 0; i < 6; i++) { c.save(); c.rotate(i * TAU / 6); line(.026, [0, 0], [0, -.11])(c); line(.02, [-.034, -.092], [0, -.062], [.034, -.092])(c); c.restore(); } }, { r: .018, h: .045 }); },
    heart() { p("#c9464f", (c) => { c.beginPath(); c.moveTo(0, .075); c.bezierCurveTo(-.15, -.03, -.06, -.12, 0, -.045); c.bezierCurveTo(.06, -.12, .15, -.03, 0, .075); c.lineWidth = .022; c.fill(); c.stroke(); }, { r: .06 }); },
    linger() { // the Linger mark: a black L with an orange sun
      p("#1b1a19", (c) => { c.beginPath(); c.moveTo(-.1, -.1); c.lineTo(-.06, -.1); c.quadraticCurveTo(-.04, .05, .1, .06); c.lineTo(.1, .1); c.lineTo(-.1, .1); c.closePath(); c.lineWidth = .03; c.fill(); c.stroke(); }, { r: .045 });
      p("#f0983a", dot(.045, -.045, .043), { r: .04 });
    },
  };
  TOP[kind]();
}
function sculptBase(g, n) {
  const m = newMaps(n), b = BODY[g.shape];
  fit = b.fit || [1, 0]; b.build(m, SHELL[g.shell], g.head); fit = [1, 0]; swell(m, .42); mould(m, 1);
  pressFace(m, g.face, b.face, g.shell === "ink" && !b.skin ? ICING : undefined); pressHat(m, g.head, b.head);
  return m;
}

/* ---- thumbnails: the same clay at 1/4 size, lit on the CPU ---- */
function paintThumb(m) {
  const n = m.n, c = Object.assign(document.createElement("canvas"), { width: n, height: n }), x = c.getContext("2d"), img = x.createImageData(n, n), d = img.data;
  const at = (i) => m.h[i] * m.cover[i] * n / 2;
  for (let y = 2; y < n - 2; y++) for (let q = 2; q < n - 2; q++) {
    const i = y * n + q, gx = (at(i + 2) - at(i - 2)) / 4, gy = (at(i + 2 * n) - at(i - 2 * n)) / 4, l = Math.hypot(gx, gy, 1);
    const lit = (gx * .5 + gy * .62 + .72) / l, hot = Math.max(0, (gx * .27 + gy * .33 + .92) / l), rim = Math.max(0, 1 - at(i) / (n * .06));
    for (let k = 0; k < 3; k++) d[i * 4 + k] = m.rgbt[i * 4 + k] * (.6 + .5 * Math.max(0, lit)) + 12 * rim + 34 * hot ** 24;
    d[i * 4 + 3] = m.cover[i] * 255;
  }
  x.putImageData(img, 0, 0);
  return c;
}
const THUMB = {
  body: (shape) => { const m = newMaps(96), b = BODY[shape]; fit = b.fit || [1, 0]; b.build(m, SHELL[b.wear[0]], "none"); fit = [1, 0]; swell(m, .42); mould(m, 1); return m; },
  head: (kind) => { const m = newMaps(96); pressHat(m, kind, [0, kind === "santa" ? .34 : .1, 1.9]); return m; },
  face: (kind, shell) => { const m = newMaps(96); press(m, SHELL[shell === "ink" ? "milk" : shell], dot(0, 0, .92, .84), { r: .6, h: .5, soft: 6 }); pressFace(m, kind, [0, -.05, 2.9]); return m; },
  deco: (kind) => { const m = newMaps(96); pressTop(m, [kind, 0, 0], { berry: 11, button: 12 }[kind] || 6); return m; },
  whole: (g) => { const m = sculptBase(g, 128); g.deco.forEach((t) => pressTop(m, t)); return m; },
};
