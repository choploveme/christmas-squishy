/* ======================== POSTER: one tall picture for WeChat, the squishy on top and a QR code of its link below ======================== */
/**
 * QR code, byte mode, error level L, versions 1 to 40, always mask 0. Returns rows of booleans (true = dark).
 * Written out here because the page must stay one offline file.
 */
function qr(value) {
  const ECC = [7, 10, 15, 20, 26, 18, 20, 24, 30, 18, 20, 24, 26, 30, 22, 24, 28, 30, 28, 28, 28, 28, 30, 30, 26, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30];
  const BLOCKS = [1, 1, 1, 1, 1, 2, 2, 2, 2, 4, 4, 4, 4, 4, 6, 6, 6, 6, 7, 8, 8, 9, 9, 10, 12, 12, 12, 13, 14, 15, 16, 17, 18, 19, 19, 20, 21, 22, 24, 25];
  const bytes = new TextEncoder().encode(value), modules = (v) => { const a = Math.floor(v / 7) + 2; return (16 * v + 128) * v + 64 - (v > 1 ? (25 * a - 10) * a - 55 + (v > 6 ? 36 : 0) : 0); };
  const total = (v) => Math.floor(modules(v) / 8), room = (v) => total(v) - ECC[v - 1] * BLOCKS[v - 1], head = (v) => (v < 10 ? 12 : 20);
  let v = 1; while (v <= 40 && room(v) * 8 < head(v) + bytes.length * 8) v++;
  if (v > 40) throw Error("too long for a QR code");

  /* ---- data, then error correction, block by block ---- */
  const bits = []; const push = (x, n) => { for (let i = n - 1; i >= 0; i--) bits.push(x >>> i & 1); };
  push(4, 4); push(bytes.length, head(v) - 4); bytes.forEach((b) => push(b, 8)); push(0, Math.min(4, room(v) * 8 - bits.length)); while (bits.length % 8) bits.push(0);
  const data = []; for (let i = 0; i < bits.length; i += 8) data.push(parseInt(bits.slice(i, i + 8).join(""), 2)); for (let pad = 236; data.length < room(v); pad ^= 253) data.push(pad);
  const mul = (x, y) => { let z = 0; for (let i = 7; i >= 0; i--) { z = z << 1 ^ (z >>> 7) * 285; z ^= (y >>> i & 1) * x; } return z; };
  const n = ECC[v - 1], count = BLOCKS[v - 1], poly = Array(n - 1).fill(0).concat(1);
  for (let i = 0, root = 1; i < n; i++, root = mul(root, 2)) for (let j = 0; j < n; j++) poly[j] = mul(poly[j], root) ^ (poly[j + 1] || 0);
  const short = count - total(v) % count, size = Math.floor(total(v) / count) - n, blocks = [];
  for (let i = 0, at = 0; i < count; i++) {
    const part = data.slice(at, at += size + (i >= short)), rest = Array(n).fill(0);
    for (const b of part) { const f = b ^ rest.shift(); rest.push(0); poly.forEach((c, j) => { rest[j] ^= mul(c, f); }); }
    blocks.push([part, rest]);
  }
  const words = []; for (const [k, len] of [[0, size + 1], [1, n]]) for (let i = 0; i < len; i++) for (const b of blocks) if (i < b[k].length) words.push(b[k][i]);

  /* ---- fixed patterns; `used` marks cells the data must go around ---- */
  const S = v * 4 + 17, grid = Array.from({ length: S }, () => Array(S).fill(false)), used = Array.from({ length: S }, () => Array(S).fill(false));
  const dot = (x, y, on) => { if (x >= 0 && y >= 0 && x < S && y < S) { grid[y][x] = !!on; used[y][x] = true; } };
  const ring = (cx, cy, r, light) => { for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) dot(cx + x, cy + y, !light.includes(Math.max(Math.abs(x), Math.abs(y)))); };
  for (let i = 0; i < S; i++) { dot(6, i, i % 2 === 0); dot(i, 6, i % 2 === 0); }
  ring(3, 3, 4, [2, 4]); ring(S - 4, 3, 4, [2, 4]); ring(3, S - 4, 4, [2, 4]);
  if (v > 1) {
    const k = Math.floor(v / 7) + 2, gap = v === 32 ? 26 : Math.ceil((v * 4 + 4) / (k * 2 - 2)) * 2, spots = [6]; for (let i = k - 2; i >= 0; i--) spots.push(S - 7 - i * gap);
    spots.forEach((x, i) => spots.forEach((y, j) => { if (!(i === 0 && j === 0) && !(i === 0 && j === k - 1) && !(i === k - 1 && j === 0)) ring(x, y, 2, [1]); }));
  }
  const FORMAT = 0b111011111000100; // level L, mask 0
  for (let i = 0; i < 15; i++) {
    const on = FORMAT >>> i & 1;
    dot(8, i < 6 ? i : i < 8 ? i + 1 : S - 15 + i, on); dot(i < 8 ? S - 1 - i : i === 8 ? 7 : 14 - i, 8, on);
  }
  dot(8, S - 8, true);
  if (v > 6) { let r = v; for (let i = 0; i < 12; i++) r = r << 1 ^ (r >>> 11) * 0x1f25; const info = v << 12 | r; for (let i = 0; i < 18; i++) { const a = S - 11 + i % 3, b = Math.floor(i / 3); dot(a, b, info >>> i & 1); dot(b, a, info >>> i & 1); } }

  /* ---- the zigzag ---- */
  let i = 0;
  for (let right = S - 1; right > 0; right -= 2) {
    if (right === 6) right = 5; const up = (right + 1 & 2) === 0;
    for (let k = 0; k < S; k++) for (const x of [right, right - 1]) { const y = up ? S - 1 - k : k; if (used[y][x]) continue; grid[y][x] = !!((words[i >>> 3] ?? 0) >>> (7 - (i & 7)) & 1) !== ((x + y) % 2 === 0); i++; }
  }
  return grid;
}

/** The squishy as it sits in its bag right now, plus the code. Returns a canvas of 1080 x 1620. */
async function poster(link) {
  const LOGO = '"ZCOOL KuaiLe"', PLAIN = '"PingFang SC","Microsoft YaHei",sans-serif', W = 1080, TOP = 1010, c = el("canvas", { width: W, height: 1620 }), x = c.getContext("2d");
  await document.fonts.load(`40px ${LOGO}`, "长按识别").catch(() => {}); // without the font the words still draw
  const say = (s, px, py, font, color, wide, align = "left") => { x.font = font; x.fillStyle = color; x.textAlign = align; x.fillText(s, px, py, wide); };
  const box = (l, t, w, h, r, color) => { x.fillStyle = color; x.beginPath(); x.roundRect(l, t, w, h, r); x.fill(); };
  x.fillStyle = "#0f4f47"; x.fillRect(0, 0, W, 1620); x.drawImage(canvas, 0, 0, W, W * canvas.height / canvas.width);
  box(250, 0, 580, 150, [0, 0, 42, 42], "#fff6e6");
  say(`送给：${who.to || "你"}`, 540, 72, `600 46px ${PLAIN}`, "#d9283f", 520, "center"); say(who.from ? `来自：${who.from}` : "用力抱一下", 540, 122, `500 29px ${PLAIN}`, "#8d6f67", 520, "center");
  box(0, TOP, W, 700, [46, 46, 0, 0], "#fff6e6");
  const code = qr(link), px = Math.floor(540 / (code.length + 8)), edge = Math.round((540 - code.length * px) / 2), left = 36, top = TOP + 35; // whole pixels keep the code sharp
  box(left, top, 540, 540, 24, "#fff"); x.fillStyle = "#000"; code.forEach((row, j) => row.forEach((on, i) => { if (on) x.fillRect(left + edge + i * px, top + edge + j * px, px, px); }));
  say("长按识别", 612, TOP + 150, `400 88px ${LOGO}`, "#d9283f", 440); say("捏开它", 612, TOP + 252, `400 88px ${LOGO}`, "#d9283f", 440);
  say("慢慢捏，蜡全碎了，", 614, TOP + 345, `500 40px ${PLAIN}`, "#4a2a2c", 440); say("里面藏着一句话。", 614, TOP + 402, `500 40px ${PLAIN}`, "#4a2a2c", 440);
  say(local ? "用自己电脑上的 Qwen4 做的" : "在 Linger 里做的", 614, TOP + 500, `400 29px ${PLAIN}`, "#8d6f67", 440); say("heylinger.com", 614, TOP + 544, `600 29px ${PLAIN}`, "#8d6f67", 440);
  return c;
}
