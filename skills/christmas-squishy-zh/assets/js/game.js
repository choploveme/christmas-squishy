/* ======================== WORDS AND LISTS ======================== */
const SHELL = { cranberry: "#b5252d", pine: "#8dac4c", gold: "#f2d468", snow: "#f3efe6", rose: "#e3a09f", ginger: "#bd7a35", ink: "#35333b", milk: "#f8e8d2" };
const GOO = { jam: "#e8304f", honey: "#ffc02e", mint: "#8ee0c4", cream: "#fbeac4", bubblegum: "#ff9fc0", blueberry: "#7f9df0" };
const FACES = ["happy", "cat", "sleepy", "wow", "grumpy", "wink", "calm", "grin"], HEADS = ["santa", "bow", "antlers", "none"];
const DECO = ["star", "berry", "holly", "candy", "snow", "heart", "button", "linger"], MIX = ["glitter", "fluff", "pearl", "frost"];
const SAYS = ["嗨，轻一点", "啊，那是我的壳", "等等，还挺舒服", "再捏捏我", "好吧，都归你"], NOTE = "圣诞快乐。有你在，真好。";
const ZH = { sharp: "升号", phones: "耳机音符", bass: "低音谱号", ink: "墨黑", milk: "奶白", calm: "呆呆", grin: "咧嘴", star: "星星", tree: "圣诞树", ginger: "姜饼", snowman: "雪人", mug: "热可可", bauble: "彩球", cranberry: "蔓越莓", pine: "松针", gold: "麦芽金", snow: "雪花", rose: "玫瑰粉", jam: "果酱", honey: "蜂蜜", mint: "薄荷", cream: "奶油", bubblegum: "泡泡糖", blueberry: "蓝莓", happy: "开心", cat: "猫猫", sleepy: "犯困", wow: "哇", grumpy: "生气", wink: "眨眼", santa: "圣诞帽", bow: "蝴蝶结", antlers: "鹿角", none: "不戴", berry: "红果", holly: "冬青", candy: "拐杖糖", heart: "爱心", button: "纽扣", linger: "Linger", glitter: "闪粉", fluff: "绒毛", pearl: "珠光", frost: "冰霜" };
const INSTALL = "https://docs.heylinger.com/install/desktop-app";
const MAKE = "https://choploveme.github.io/christmas-squishy/make/"; // squishies are made in Linger; a gift page only opens them
const pick = (list, v) => (list.includes(v) ? v : list[0]);
const text = (v, n) => String(v ?? "").slice(0, n);
const el = (tag, props = {}, ...kids) => { const { pressed, style, ...more } = props, n = Object.assign(document.createElement(tag), more); if (pressed !== undefined) n.setAttribute("aria-pressed", pressed); if (style) n.style.cssText = style; n.append(...kids.filter((k) => k != null)); return n; };
const $ = (id) => document.getElementById(id), root = $("sq"), panel = $("sq-panel"), over = $("sq-over");
const svg = (d) => el("span", { className: "ic", innerHTML: `<svg viewBox="0 0 24 24">${d}</svg>` });
const ICON = {
  next: '<path d="M4 12h15M13 6l6 6-6 6"/>', back: '<path d="M20 12H5M11 6l-6 6 6 6"/>', undo: '<path d="M4 9h10a5 5 0 0 1 0 10H9M8 5 4 9l4 4"/>', again: '<path d="M20 12a8 8 0 1 1-2.5-5.8M20 3v4h-4"/>',
  bin: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5"/>', music: '<path d="M9 18V6l11-2v12"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="16" r="2.5"/>', sound: '<path d="M4 10v4h4l5 4V6L8 10zM16.5 9a4 4 0 0 1 0 6M19 6.500a8 8 0 0 1 0 11"/>', slash: '<path d="M3 3l18 18"/>', close: '<path d="M6 6l12 12M18 6L6 18"/>',
  shelf: '<path d="M3 20h18M3 11h18M4 20V4h16v16"/><circle cx="9" cy="8" r="1.6"/><circle cx="15" cy="17" r="1.6"/>', keep: '<path d="M12 20S4 15 4 9.300A4.200 4.200 0 0 1 12 7a4.200 4.200 0 0 1 8 2.300C20 15 12 20 12 20z"/>',
};
const FRAMED = window.self !== window.top; // Linger cards: no downloads, no storage

/* ======================== GIFT DATA: everything read from outside passes through clean() ======================== */
const DATA = (() => {
  const base = JSON.parse($("sq-data").textContent);
  try { const raw = atob(location.hash.slice(1).replace(/-/g, "+").replace(/_/g, "/")); return raw ? JSON.parse(new TextDecoder().decode(Uint8Array.from(raw, (c) => c.charCodeAt(0)))) : base; } catch { return base; }
})();
const place = (names, shape) => names.map((t, i) => (Array.isArray(t) ? [...t] : [t, ...BODY[shape].slots[i % BODY[shape].slots.length]]));
function clean(x = {}) {
  const shape = pick(Object.keys(BODY), x.shape), says = Array.isArray(x.says) ? x.says : [];
  return {
    shape, shell: pick([BODY[shape].wear[0], ...Object.keys(SHELL)], x.shell), goo: pick([BODY[shape].wear[1], ...Object.keys(GOO)], x.goo), face: pick([BODY[shape].look || "happy", ...FACES], x.face), head: pick(HEADS, x.head),
    deco: place(Array.isArray(x.deco) ? x.deco : [], shape).filter((t) => DECO.includes(t[0]) && Math.abs(t[1]) <= 1 && Math.abs(t[2]) <= 1).slice(0, 14),
    mix: (Array.isArray(x.mix) ? x.mix : []).filter((m) => MIX.includes(m)), coats: Math.max(0, Math.min(5, x.coats | 0)),
    says: SAYS.map((s, i) => text(says[i], 80) || s), note: text(x.note, 200) || NOTE, name: text(x.name, 40), why: text(x.why, 90),
  };
}
const ideas = (DATA.ideas || []).slice(0, 3).map(clean), who = { to: text(DATA.to, 30), from: text(DATA.from, 30) };
const GIFT = DATA.mode === "gift";
if (!GIFT && JSON.parse($("sq-data").textContent).hosted) location.replace(MAKE);
let receiving = GIFT, ideaIndex = 0, g = clean(GIFT ? DATA.gift : ideas[0] || { deco: ["holly", "snow"] });
let screen = GIFT ? "gift" : "edit", tab = ideas.length ? "idea" : "shape", brush = "star", local = !!DATA.local;

/* ======================== SOFT BODY + SHELL ======================== */
const V = GRID * GRID, rest = new Float32Array(V * 2), off = new Float32Array(V * 3), vel = new Float32Array(V * 3), set = new Float32Array(V * 2), pos = new Float32Array(V * 3), bulk = new Float32Array(V);
for (let i = 0; i < V; i++) { rest[i * 2] = ((i % GRID) / (GRID - 1) * 2 - 1) * SIZE; rest[i * 2 + 1] = (Math.floor(i / GRID) / (GRID - 1) * 2 - 1) * SIZE; }
const cells = new Float32Array(CELLS * CELLS * 4), cellVertex = new Int32Array(CELLS * CELLS), alive = [], fingers = new Map();
const spring = (v = 0) => ({ v, d: 0, goal: v }), step = (s, k, c, dt) => { s.d += ((s.goal - s.v) * k - s.d * c) * dt; s.v += s.d * dt; };
const cam = { x: spring(), y: spring(), z: spring(1), bag: spring(), pot: spring(), glow: spring(), tx: spring(), ty: spring(), load: spring() };
const dip = { goal: 0, y: spring(), held: 0, auto: false, splash: 0, stir: 0 };
let maps, baseMaps, progress = 0, spoken = 0, time = 0, lastTouch = 0, speed = 0;
const gauss = (d2, s) => Math.exp(-d2 / (2 * s * s)), cracky = () => ["gift", "test", "open"].includes(screen);

function freshShell() {
  alive.length = 0; set.fill(0); progress = spoken = 0;
  for (let i = 0; i < CELLS * CELLS; i++) {
    const jx = .15 + Math.random() * .7, jy = .15 + Math.random() * .7, u = (i % CELLS + jx) / CELLS, v = (Math.floor(i / CELLS) + jy) / CELLS, j = Math.floor(v * N) * N + Math.floor(u * N);
    cells.set([jx, jy, 0, Math.random()], i * 4); cellVertex[i] = Math.round(v * (GRID - 1)) * GRID + Math.round(u * (GRID - 1));
    if (maps.cover[j] > .5 && maps.rgbt[j * 4 + 3] < 128) alive.push(i);
  }
  R.cells(cells);
}
function crackShell(dt) {
  let hits = 0; const tough = 1.7 / (.8 + .14 * g.coats);
  for (const f of fingers.values()) for (const i of alive) {
    const v = cellVertex[i] * 3, near = gauss((pos[v] - f.x) ** 2 + (pos[v + 1] - f.y) ** 2, .19), was = cells[i * 4 + 2];
    if (near < .04 || was >= 1) continue;
    const now = Math.min(1, was + near * (f.press * .62 + f.speed * .85) * (.5 + cells[i * 4 + 3]) * dt * tough), first = !was && now > .012;
    cells[i * 4 + 2] = first ? .09 : was ? now : 0;
    if (first || Math.floor(now * 6) > Math.floor(was * 6)) hits++;
    if (!was && !first && Math.random() < near * f.press * dt * 7) { cells[i * 4 + 2] = .07; hits++; }
  }
  if (hits) { sound?.crackle(Math.min(1, hits / 5), g.coats); R.cells(cells); navigator.vibrate?.(5); }
  progress = Math.min(1, alive.reduce((s, i) => s + cells[i * 4 + 2], 0) / Math.max(1, alive.length) / .8);
}
/** Under-damped springs give the jelly wobble; `set` is what the kneaded goo remembers. */
function physics(dt) {
  let motion = 0, load = 0, tx = 0, ty = 0;
  for (const f of fingers.values()) { f.press = Math.min(1, f.press + dt * 1.7); load += f.press; tx += f.x * f.press; ty += f.y * f.press; }
  cam.load.goal = Math.min(1.3, load); cam.tx.goal = -tx * .16; cam.ty.goal = -ty * .16;
  for (let i = 0; i < V; i++) {
    const a = i * 3, x = pos[a], y = pos[a + 1], x0 = i % GRID, row = i - x0, L_ = cam.load.v;
    let gx = set[i * 2] + rest[i * 2] * .085 * L_, gy = set[i * 2 + 1] - rest[i * 2 + 1] * .055 * L_, gz = L_ * .06;
    for (const f of fingers.values()) {
      const dx = x - f.x, dy = y - f.y, d = Math.hypot(dx, dy) + 1e-4, grab = gauss((rest[i * 2] + set[i * 2] - f.x0) ** 2 + (rest[i * 2 + 1] + set[i * 2 + 1] - f.y0) ** 2, .31), push = f.press * .17 * Math.min(1, d / .2) * gauss(d * d, .33);
      gx += (f.x - f.x0) * grab * .9 + dx / d * push; gy += (f.y - f.y0) * grab * .9 + dy / d * push; gz += f.press * (.42 * gauss((d - .37) ** 2, .14) - .74 * gauss(d * d, .165));
    }
    const goal = [gx, gy, Math.max(-.8, gz)], l = x0 ? a - 3 : a, r = x0 < GRID - 1 ? a + 3 : a, u = row ? a - GRID * 3 : a, b = row < V - GRID ? a + GRID * 3 : a;
    for (let k = 0; k < 3; k++) {
      const o = off[a + k];
      vel[a + k] = (vel[a + k] + ((goal[k] - o) * 175 + ((off[l + k] + off[r + k] + off[u + k] + off[b + k]) / 4 - o) * 950) * dt) * Math.exp(-dt * 8.5);
      motion += Math.abs(vel[a + k]);
    }
  }
  const mush = cracky() ? progress : 0, hold = +!!fingers.size;
  for (let i = 0; i < V; i++) {
    const a = i * 3;
    for (let k = 0; k < 3; k++) off[a + k] += vel[a + k] * dt;
    for (let k = 0; k < 2; k++) {
      const s = set[i * 2 + k]; set[i * 2 + k] = Math.max(-.26, Math.min(.26, s + ((off[a + k] - s) * mush * hold * 1.1 - s * (.4 - .15 * mush)) * dt));
      pos[a + k] = rest[i * 2 + k] + off[a + k] + (k ? cam.ty.v : cam.tx.v) * bulk[i]; // high points lean further: the body turns in space
    }
    pos[a + 2] = off[a + 2];
  }
  speed = motion / V;
}
const boing = (k = 1) => { for (let i = 0; i < V; i++) { vel[i * 3] += rest[i * 2] * 2 * k; vel[i * 3 + 1] -= rest[i * 2 + 1] * 2 * k; } };

/* ======================== SOUND SWITCHES ======================== */
let sound, audio; const on = { music: true, effects: true };
function wake() {
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC || audio?.state === "running") return;
  audio ??= new AC(); // phones only allow sound after a finger lifts: until then there is no `sound`, so nothing piles up
  audio.resume().then(() => { sound ??= makeSound(audio); sound.effects(on.effects); tuneIn(); }, () => {});
}
document.addEventListener("visibilitychange", () => { if (document.hidden) audio?.suspend(); else audio?.resume().catch(() => {}); }); // music must not follow the user back into a chat
const tuneIn = () => sound?.music(on.music && screen !== "edit"); // from the bag onwards, softly, forever

/* ======================== PANELS ======================== */
const button = (label, onclick, className = "pill", extra = {}) => el("button", { type: "button", onclick, className, ...extra }, label);
const round = (icon, label, onclick, extra = {}) => button(svg(ICON[icon]), onclick, `round ${extra.className || ""}`, { ariaLabel: label, title: label, disabled: !!extra.disabled });
const thumbs = {}, thumb = (kind, ...a) => { const c = (thumbs[`${kind}${a}`] ??= paintThumb(THUMB[kind](...a))), copy = el("canvas", { width: c.width, height: c.height }); copy.getContext("2d").drawImage(c, 0, 0); return copy; };
const tiles = (label, key, list, draw, after) => el("div", { className: "line" }, el("span", {}, label), el("div", { className: "tiles slide", onwheel: (e) => { const t = e.currentTarget, was = t.scrollLeft; if (!e.deltaX) t.scrollLeft += e.deltaY; if (t.scrollLeft !== was) e.preventDefault(); } }, ...list.map((v) => button(v === "none" ? "/" : draw(v), () => change({ [key]: v }, after), "tile", { pressed: g[key] === v, ariaLabel: `${label}：${ZH[v]}`, title: ZH[v] }))));
const goos = (label, key, set_) => el("div", { className: "line" }, el("span", {}, label), el("div", { className: "tiles" }, ...Object.entries(set_).map(([k, c]) => button("", () => change({ [key]: k }), "goo", { style: `--c:${c}`, pressed: g[key] === k, ariaLabel: `${label}：${ZH[k]}`, title: ZH[k] }))));
const field = (label, key, max, more = {}) => el("label", { className: "field" }, el("span", {}, label), el("input", { value: who[key], maxLength: max, oninput: (e) => { who[key] = e.target.value; tags(); }, ...more }));
const TABS = ["idea", "shape", "color", "deco", "wax"].filter((t) => t !== "idea" || ideas.length), TITLE = { idea: "灵感", shape: "造型", color: "配色", deco: "装饰", wax: "裹蜡" };
const tabs = () => el("div", { className: "tabs" }, ...TABS.map((t) => button(TITLE[t], () => openTab(t), "", { pressed: tab === t })));
const next = () => round("next", "下一步", () => openTab(TABS[TABS.indexOf(tab) + 1]), { className: "go push" });
const toggle = (key) => { const b = round(key === "music" ? "music" : "sound", key === "music" ? "音乐" : "音效", () => { on[key] = !on[key]; wake(); tuneIn(); sound?.effects(on.effects); paint(); }); const paint = () => { b.classList.toggle("off", !on[key]); b.setAttribute("aria-pressed", on[key]); b.firstChild.firstChild.innerHTML = ICON[key === "music" ? "music" : "sound"] + (on[key] ? "" : ICON.slash); }; paint(); return b; };
const maker = () => el("p", { className: "by" }, local ? `${who.from || "朋友"}用自己电脑上的 Qwen4 做的。` : `${who.from || "朋友"}在 Linger 里做的。`, el("a", { href: INSTALL, target: "_blank", rel: "noopener" }, "获取 Linger"));

const keeper = () => { const kept = isKept(); return Object.assign(round("keep", kept ? "已经在收藏架上" : "放上收藏架", keep, { className: kept ? "kept" : "", disabled: kept }), { id: "sq-keep" }); };

const EDIT = {
  idea: () => [el("div", { className: "ideas" }, ...ideas.map((x, i) => el("button", { type: "button", className: "idea", pressed: ideaIndex === i, onclick: () => { ideaIndex = i; change(clean(x)); } }, (() => { const c = x.pic ??= paintThumb(THUMB.whole(x)); return c; })(), el("b", {}, x.name), el("span", {}, x.why)))), el("div", { className: "foot" }, next())],
  shape: () => [tiles("身体", "shape", Object.keys(BODY), (v) => thumb("body", v), () => { [g.shell, g.goo] = BODY[g.shape].wear; g.face = BODY[g.shape].look || g.face; g.deco = place(g.deco.map((t) => t[0]).slice(0, 6), g.shape); }), tiles("头饰", "head", HEADS, (v) => thumb("head", v)), tiles("表情", "face", FACES, (v) => thumb("face", v, g.shell)), el("div", { className: "foot" }, next())],
  color: () => [el("div", { className: "line roomy" }, ...goos("外壳", "shell", SHELL).children), el("div", { className: "line roomy" }, ...goos("内馅", "goo", GOO).children), el("div", { className: "foot" }, next())],
  deco: () => [el("div", { className: "deco" }, ...DECO.map((d) => { const b = button(thumb("deco", d), null, "tile", { ariaLabel: ZH[d], title: ZH[d], pressed: brush === d }); b.onpointerdown = (e) => carry(e, b, d); b.onkeydown = (e) => { if (e.key === "Enter" || e.key === " ") addDeco(d); }; return b; })),
    el("div", { className: "foot" }, round("undo", "撤销", () => { g.deco.pop(); applyDeco(); }), round("bin", "全部清掉", () => { g.deco = []; applyDeco(); }), next())],
  wax: () => [],
};
const PANEL = {
  edit: () => [tabs(), ...EDIT[tab]()],
  bagged: () => [el("div", { className: "two" }, field("送给", "to", 12, { placeholder: "TA 的名字" }), field("来自", "from", 12, { placeholder: "你的名字" })),
    el("label", { className: "field tall" }, el("textarea", { rows: 2, value: g.note, maxLength: 60, oninput: (e) => { g.note = e.target.value.replace(/\n/g, " "); tags(); } }), el("small", {}, "藏在最里面，要慢慢捏很久才会看到。")),
    el("div", { className: "foot" }, round("back", "返回", () => go("edit")), keeper(), button("先捏捏", () => go("test")), button("发到微信", send, "pill go"))],
  gift: () => [el("div", { className: "bar", role: "progressbar", ariaLabel: "蜡壳碎了多少" }, el("i", { id: "sq-bar" })), el("div", { className: "foot" }, screen === "test" ? round("back", "返回", () => (home ? leave() : go("bagged"))) : null, maker(), toggle("music"), toggle("effects"))],
  open: () => (receiving ? [el("div", { className: "foot" }, button("在 Linger 里回捏一颗", () => (location.href = MAKE), "pill go"))] : []),
};
PANEL.test = PANEL.gift;
const JAR = { glitter: ["#ffcf4d", "#fff3c0"], fluff: ["#ffb3c6", "#ffe3ea"], pearl: ["#c9c4f5", "#d5fbef"], frost: ["#eef6fb", "#ffffff"] }, SPOT = { glitter: "left:3%;top:13%", fluff: "left:3%;top:39%", pearl: "right:3%;top:13%", frost: "right:3%;top:39%" };
const jarArt = ([a, b]) => `<svg viewBox="0 0 54 62"><rect x="12" y="3" width="30" height="11" rx="5" fill="#d9283f"/><rect x="12" y="3" width="30" height="4" rx="2" fill="#ff7d86"/><path d="M9 20q0-7 7-7h22q7 0 7 7v30q0 9-9 9H18q-9 0-9-9z" fill="#ffffff66" stroke="#fff" stroke-width="2.5"/><path d="M12 30q8-5 15 0t15 0v20q0 6-7 6H19q-7 0-7-6z" fill="${a}"/>${[[18, 38], [27, 44], [36, 37], [22, 50], [33, 51], [28, 35]].map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="${2 + i % 2}" fill="${b}"/>`).join("")}<path d="M15 21v14" stroke="#fff" stroke-width="4" stroke-linecap="round"/></svg>`;
const OVER = {
  wax: () => [...MIX.map((m) => { const b = el("button", { type: "button", className: "jar", style: SPOT[m], pressed: g.mix.includes(m), innerHTML: jarArt(JAR[m]) + ZH[m], onclick: () => { g.mix = g.mix.includes(m) ? g.mix.filter((x) => x !== m) : [...g.mix, m]; b.setAttribute("aria-pressed", g.mix.includes(m)); wake(); if (g.mix.includes(m)) { sound?.pour(); sprinkle(JAR[m], b); } dip.stir += .6; dip.splash = Math.max(dip.splash, .5); } }); return b; }),
    el("div", { className: "dip" }, button("浸一下", () => { wake(); dip.auto = true; }), el("div", { className: "coats", id: "sq-coats", ariaLabel: "裹了几层蜡" }, ...[0, 1, 2, 3, 4].map((i) => el("i", { className: i < g.coats ? "on" : "" }))), round("next", "装袋", () => go("bagged"), { className: "go", disabled: !g.coats }))],
  open: () => [el("div", { className: "letter" }, g.note, who.from ? el("small", {}, `爱你的 ${who.from}`) : null, maker()), el("div", { className: "end" }, round("again", "再捏一次", () => go(receiving ? "gift" : "test")), toggle("music"), home ? null : keeper(), receiving ? null : button(home ? "收藏架" : "好了", () => (home ? leave() : go("bagged")), "pill go"))],
};

function tags() {
  $("sq-keep")?.replaceWith(keeper()); // an edited squishy is a new one: the heart opens again
  $("sq-to").textContent = `送给：${who.to || "你"}`; $("sq-from").textContent = who.from ? `来自：${who.from}` : "用力抱一下";
  $("sq-local").replaceChildren(...(local ? [el("i"), "本地 Qwen4"] : []));
}
function show() {
  const dipping = screen === "edit" && tab === "wax";
  root.classList.toggle("dipping", dipping); root.classList.toggle("bagged", screen !== "edit"); root.classList.toggle("done", screen === "open"); root.classList.toggle("snug", dipping || screen === "gift" || screen === "test");
  const slid = [...panel.querySelectorAll(".slide")].map((t) => t.scrollLeft); // picking a tile must not send its row back to the start
  panel.replaceChildren(...PANEL[screen]().filter(Boolean)); panel.querySelectorAll(".slide").forEach((t, i) => { t.scrollLeft = slid[i] || 0; const a = t.getBoundingClientRect(), b = t.querySelector("[aria-pressed=true]").getBoundingClientRect(); t.scrollLeft += Math.max(0, b.right - a.right + 30) + Math.min(0, b.left - a.left - 30); }); // the chosen tile is always in sight
  over.replaceChildren(...(OVER[dipping ? "wax" : screen]?.() || [])); tags();
  $("sq-shelf").classList.toggle("away", dipping || !!home); $("sq-count").textContent = shelf().length || "";
  cam.pot.goal = +dipping; cam.bag.goal = +(screen !== "edit"); cam.glow.goal = +(screen === "open"); cam.z.goal = dipping ? .56 : screen === "edit" ? .95 : screen === "open" ? .72 : .93; tuneIn();
}
function openTab(t) { tab = t; dip.auto = false; dip.goal = 0; show(); }
function go(to) { screen = to; if (["gift", "test", "bagged"].includes(to)) { if (GIFT || to !== "gift") g.coats ||= 1; freshShell(); boing(.6); } $("sq-say").classList.remove("on"); show(); }
function change(patch, after) { Object.assign(g, patch); after?.(); g.coats = 0; resculpt(); boing(); show(); }
function resculpt() { baseMaps = sculptBase(g); applyDeco(); }
function applyDeco() {
  maps = copyMaps(baseMaps); g.deco.forEach((t) => pressTop(maps, t)); R.maps(maps);
  for (let i = 0; i < V; i++) bulk[i] = maps.h[Math.min(N - 1, Math.round(Math.floor(i / GRID) / (GRID - 1) * (N - 1))) * N + Math.round(i % GRID / (GRID - 1) * (N - 1))];
}
const fleck = (x, y, s, c, r = "50%", from = "") => el("i", { className: "fleck", style: `--x:${x}px;--y:${y}px;--s:${s}px;--c:${c};--r:${r};${from}`, onanimationend: (e) => e.target.remove() });
function sprinkle(colors, jar) { const a = jar.getBoundingClientRect(), b = over.getBoundingClientRect(), x = a.left - b.left + 30, y = a.top - b.top + 30; for (let i = 0; i < 18; i++) over.append(fleck(b.width / 2 - x + (Math.random() - .5) * 130, b.height * .7 - y, 3 + Math.random() * 6, colors[i % 2], "50%", `left:${x}px;top:${y}px;animation-duration:${.7 + Math.random() * .7}s`)); }
function celebrate() { const c = [SHELL[g.shell], GOO[g.goo], "#fff", "#ffcf4d"]; for (let i = 0; i < 46; i++) { const a = Math.random() * TAU, d = 110 + Math.random() * 210; over.append(fleck(Math.cos(a) * d, Math.sin(a) * d - 40, 5 + Math.random() * 11, c[i % 4], i % 3 ? "50%" : "35% 65% 50% 50%")); } boing(2.2); sound?.plop(); }

/* ======================== GIFTING ======================== */
const one = (s) => s.replace(/\s+/g, " ").trim();
function order(title = "请把这颗圣诞捏捏发到微信：") {
  const at = (v) => Math.round((v + 1) * 50);
  return [title, ...(ideas.length ? [`idea: ${ideaIndex + 1} ${text(DATA.batch, 8)}`] : []), `body: ${g.shape} ${g.shell} ${g.goo} ${g.face} ${g.head}`, `deco: ${g.deco.map(([n, x, y]) => `${n}@${at(x)},${at(y)}`).join(" ") || "none"}`,
    `wax: ${[g.coats, ...g.mix].join(" ")}`, `to: ${one(who.to)}`, `from: ${one(who.from)}`, `note: ${one(g.note) || NOTE}`, ...(session.some(sameAs(current())) ? ["keep: yes"] : [])].join("\n");
}
function toast(title, line, ...more) { const t = el("div", { className: "toast", onclick: (e) => e.target.tagName !== "TEXTAREA" && t.remove() }, el("b", {}, title), line, ...more); over.querySelector(".toast")?.remove(); over.append(t); }
/** execCommand, because WeChat and Linger cards both refuse navigator.clipboard. */
function copy(value) {
  const box = el("textarea", { value, readOnly: true, style: "position:absolute;opacity:0;height:1px" });
  root.append(box); box.select(); box.setSelectionRange(0, value.length); // iOS needs the range
  const ok = document.execCommand("copy"); box.remove(); return ok;
}
/** The helper on this computer takes the order. Its address comes from the card itself, never from a link. */
const HELPER = /^http:\/\/127\.0\.0\.1:\d+\/\w+$/.exec(JSON.parse($("sq-data").textContent).helper)?.[0];
const ask = (what, body) => (HELPER ? fetch(`${HELPER}/${what}`, { method: "POST", body }).then((r) => r.ok, () => false) : Promise.resolve(false));
let sending = false;
async function sendFromCard() {
  if (sending) return;
  if (!one(who.from)) { const box = panel.querySelectorAll(".two input")[1]; box.placeholder = "先写你的名字"; box.focus(); return; }
  const value = order(), to = one(who.to) || "TA"; // the player may move on to another squishy while this one is wrapped
  sending = true; if (HELPER) toast("正在打包…", "马上打开微信。");
  const done = await ask("send", value); sending = false;
  if (done) toast("微信打开了", `选 ${to}，粘贴，发送。想让我来发，就在对话里说“帮我发”。`);
  else handOver(value, "微信没打开", "已经复制好了：粘贴到对话里发出来，我接着弄。");
}
/** Without the helper a Linger card can only copy text; the user pastes it and the agent does the rest. */
function handOver(value, done, line) {
  const ok = copy(value);
  toast(ok ? done : "还差一步", ok ? line : "把这段复制到对话里：", ok ? "" : el("textarea", { rows: 5, readOnly: true, value }));
}
const packed = (data) => btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(data)))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
function send() {
  if (FRAMED) { sendFromCard(); return; }
  const short = (v) => Math.round(v * 100) / 100, { name, why, pic, ...gift } = { ...g, note: one(g.note) || NOTE, deco: g.deco.map(([n, x, y]) => [n, short(x), short(y)]) };
  const data = { mode: "gift", local, to: one(who.to), from: one(who.from), gift };
  if (location.protocol === "https:") share(`${location.href.split("#")[0]}#${packed(data)}`); else saveFile(data);
}
/** No address, no link: the gift is a file, and a computer has to open it. */
function saveFile(data) {
  const html = SOURCE.replace(/(<script id="sq-data"[^>]*>)[^]*?(<\/script>)/, (_, a, b) => a + JSON.stringify(data).replace(/</g, "\\u003c") + b);
  const a = el("a", { href: URL.createObjectURL(new Blob([html], { type: "text/html" })), download: `给${data.to.replace(/[^\p{L}\p{N}]+/gu, "-") || "你"}的圣诞捏捏.html` });
  a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  toast("礼物存好了", "把刚下载的文件用微信发给 TA，请 TA 在电脑上打开。");
}
/** WeChat forwards a picture by long press, so the poster is a real <img>, not a canvas. */
async function share(link) {
  const drawn = await poster(link), pic = drawn.toDataURL("image/jpeg", .92), touch = matchMedia("(hover:none)").matches, png = await new Promise((r) => drawn.toBlob(r, "image/png"));
  const file = new File([png], "圣诞捏捏.png", { type: "image/png" }), direct = touch ? !!navigator.canShare?.({ files: [file] }) : !!(window.ClipboardItem && navigator.clipboard?.write); // WeChat's own browser has neither: long press stays
  const hand = async () => { try { if (touch) await navigator.share({ files: [file] }); else { await navigator.clipboard.write([new ClipboardItem({ "image/png": png })]); one_.textContent = "图片复制好了，去微信粘贴"; } } catch (e) { if (e.name !== "AbortError") one_.textContent = "没发出去，长按或右键图片"; } };
  const one_ = direct ? button(`一键发送给${one(who.to) || " TA"}`, hand, "pill go") : null;
  const text_ = button("复制链接", () => { text_.textContent = copy(`${one(who.to) || "嗨"}，我给你捏了一颗圣诞捏捏。慢慢捏，蜡全碎了，里面藏着一句话。\n${link}`) ? "复制好了，去微信粘贴" : "没复制上，用图片吧"; }, direct ? "pill" : "pill go");
  $("sq-share")?.remove();
  root.append(el("div", { id: "sq-share", className: "gallery share", role: "dialog", ariaLabel: "发到微信" }, el("h2", {}, "发到微信"), el("img", { src: pic, alt: "带二维码的圣诞捏捏图片" }),
    el("p", {}, touch ? "长按图片，发送给朋友" : "右键复制图片，到微信里粘贴"), el("div", { className: "foot" }, round("close", "关闭", () => $("sq-share").remove()), ...[text_, one_].filter(Boolean))));
}

/* ======================== HANDS ======================== */
const world = (e) => { const b = canvas.getBoundingClientRect(); return [((e.clientX - b.left) / b.width * 2 - 1 - cam.x.v) / cam.z.v, (((e.clientY - b.top) / b.height * 2 - 1) * ASPECT - cam.y.v) / cam.z.v]; };
const onBody = (u, v) => Math.abs(u) < 1 && Math.abs(v) < 1 && baseMaps.cover[Math.floor((v + 1) / 2 * N) * N + Math.floor((u + 1) / 2 * N)] > .5;
let dragging = null;
function addDeco(kind, u, v) {
  if (g.deco.length >= 14) return null;
  const free = BODY[g.shape].slots.find(([x, y]) => g.deco.every((t) => Math.hypot(t[1] - x, t[2] - y) > .12)) || [Math.random() * .5 - .25, Math.random() * .4 + .1];
  const t = [kind, u ?? free[0], v ?? free[1]]; g.deco.push(t); applyDeco(); boing(.12); return t;
}
/** Tap a decoration to pick it up, then tap the body; or carry it over in one drag. */
function carry(e, tile, kind) {
  brush = kind; panel.querySelectorAll(".deco .tile").forEach((t) => t.setAttribute("aria-pressed", t === tile)); wake(); tile.setPointerCapture(e.pointerId);
  const from = [e.clientX, e.clientY], ghost = thumb("deco", kind); let moved = false; ghost.className = "ghost";
  tile.onpointermove = (m) => { if (!moved && Math.hypot(m.clientX - from[0], m.clientY - from[1]) < 6) return; if (!moved) root.append(ghost); moved = true; ghost.style.left = `${m.clientX}px`; ghost.style.top = `${m.clientY}px`; };
  tile.onpointerup = tile.onpointercancel = (m) => { tile.onpointermove = tile.onpointerup = tile.onpointercancel = null; ghost.remove(); const [x, y] = world(m), u = x / SIZE, v = y / SIZE; if (moved && onBody(u, v)) addDeco(kind, u, v); };
}
const HAND = {
  deco: {
    down(x, y) { const u = x / SIZE, v = y / SIZE; dragging = g.deco.find((t) => Math.hypot(t[1] - u, t[2] - v) < .12) || (onBody(u, v) ? addDeco(brush, u, v) : null); },
    move(x, y) { if (dragging) { dragging[1] = Math.max(-1, Math.min(1, x / SIZE)); dragging[2] = Math.max(-1, Math.min(1, y / SIZE)); applyDeco(); } },
    up() { if (dragging && !onBody(dragging[1], dragging[2])) { g.deco = g.deco.filter((t) => t !== dragging); applyDeco(); } dragging = null; },
  },
  wax: { down(x, y, e) { dip.auto = false; dip.grab = e.clientY - dip.goal * canvas.clientHeight * DEPTH; }, move(x, y, e) { dip.goal = Math.max(0, Math.min(1, (e.clientY - dip.grab) / canvas.clientHeight / DEPTH)); }, up() { dip.goal = 0; } },
};
const DEPTH = .36, HANG = -.36; // how far the body travels into the pot, and where it waits
const tool = () => (screen === "edit" ? HAND[tab] : null);
canvas.addEventListener("pointerdown", (e) => { wake(); canvas.setPointerCapture(e.pointerId); lastTouch = time; const [x, y] = world(e); if (tool()) { tool().down(x, y, e); return; } fingers.set(e.pointerId, { x, y, x0: x, y0: y, press: .12, speed: 0 }); sound?.touch(); });
canvas.addEventListener("pointermove", (e) => {
  if (!canvas.hasPointerCapture(e.pointerId)) return; lastTouch = time; // only drags that began on the canvas
  const [x, y] = world(e), f = fingers.get(e.pointerId);
  if (tool()) { tool().move(x, y, e); return; }
  if (!f) return;
  const dx = x - f.x0, dy = y - f.y0, k = Math.min(1, .5 / (Math.hypot(dx, dy) + 1e-6)), nx = f.x0 + dx * k, ny = f.y0 + dy * k;
  f.speed = Math.min(1.5, f.speed + Math.hypot(nx - f.x, ny - f.y) * 5); f.x = nx; f.y = ny;
});
/** With a mouse, the picked decoration hovers under the pointer, so it is clear that the next click places it. */
const hover = el("div", { className: "ghost" });
function hint(e) {
  if (screen !== "edit" || tab !== "deco" || e.pointerType !== "mouse" || e.buttons || !onBody(...world(e).map((v) => v / SIZE))) { hover.remove(); return; }
  if (hover.dataset.kind !== brush) { hover.dataset.kind = brush; hover.replaceChildren(thumb("deco", brush)); }
  hover.style.left = `${e.clientX}px`; hover.style.top = `${e.clientY}px`; if (!hover.isConnected) root.append(hover);
}
for (const type of ["pointermove", "pointerdown", "pointerleave"]) canvas.addEventListener(type, hint);
const lift = (e) => { tool()?.up(); if (fingers.delete(e.pointerId)) sound?.peel(cracky() ? progress : .1); };
root.addEventListener("pointerup", wake); canvas.addEventListener("pointerup", lift); canvas.addEventListener("pointercancel", lift);
canvas.addEventListener("keydown", (e) => { if (e.code !== "Space" || e.repeat) return; e.preventDefault(); wake(); if (tool() === HAND.wax) { dip.auto = true; return; } if (tool()) return; const x = Math.random() * .8 - .4, y = Math.random() * .9 - .35; fingers.set("key", { x, y, x0: x, y0: y, press: .3, speed: .3 }); });
canvas.addEventListener("keyup", () => fingers.delete("key")); canvas.addEventListener("blur", () => fingers.clear());

/* ======================== LOOP ======================== */
const WHEN = [.03, .22, .42, .62, .82]; let sayTimer, last = 0, skip = 0;
function speak(line) { const s = $("sq-say"); s.textContent = line; s.classList.add("on"); clearTimeout(sayTimer); sayTimer = setTimeout(() => s.classList.remove("on"), 3000); }
function story() {
  while (spoken < 5 && progress >= WHEN[spoken]) speak(g.says[spoken++]);
  const bar = $("sq-bar"); if (bar) bar.style.width = `${progress / .97 * 100}%`;
  if (progress >= .97 && screen !== "open") { go("open"); celebrate(); }
}
/** Two seconds under the wax is one coat. */
function dunk(dt) {
  if (dip.auto) dip.goal = 1;
  const was = dip.y.v; dip.y.goal = dip.goal; step(dip.y, 70, 13, dt);
  const under = dip.y.v > .72; if (was <= .6 && dip.y.v > .6) { sound?.plop(); dip.splash = 1; }
  dip.splash = Math.max(under ? .22 : 0, dip.splash * Math.exp(-dt * 1.6));
  if (under && g.coats < 5) { dip.held += dt; if (Math.random() < dt * 9) sound?.bubble(.12); }
  if (!under) dip.held = 0;
  const dot_ = $("sq-coats")?.children[g.coats]; dot_?.style.setProperty("--k", `${Math.min(100, dip.held * 50)}%`);
  if (dip.held >= 2) { g.coats++; dip.held = 0; dot_.className = "on"; over.querySelector(".go").disabled = false; sound?.layer(); if (dip.auto) { dip.auto = false; dip.goal = 0; } }
  if (dip.auto && g.coats >= 5) { dip.auto = false; dip.goal = 0; }
}
function frame(now) {
  requestAnimationFrame(frame);
  const raw = (now - last) / 1000, busy = fingers.size || speed > .004 || time - lastTouch < 1.5 || screen === "open" || Object.values(cam).some((s) => Math.abs(s.goal - s.v) > .002) || (tab === "wax" && screen === "edit");
  if (!busy && ++skip % 3) return; // idle: only snow and lights move
  const dt = Math.min(.04, raw || .016); last = now; time += dt; sound?.feed();
  const dipping = screen === "edit" && tab === "wax"; if (dipping) dunk(dt); else dip.y.v = dip.y.d = dip.y.goal = dip.splash = dip.held = 0;
  cam.y.goal = dipping ? HANG + dip.y.v * DEPTH * 2 * ASPECT : screen === "edit" ? .05 : screen === "open" ? -.16 : .11; cam.x.goal = dipping ? Math.sin(time * 1.3) * .012 * (1 - dip.y.v) : 0;
  for (const [k, s] of Object.entries(cam)) for (let i = 0; i < 2; i++) step(s, k === "y" && dipping ? 400 : k === "bag" || k === "pot" || k === "glow" ? 40 : 120, k === "y" && dipping ? 38 : k === "bag" || k === "pot" || k === "glow" ? 12 : 11, dt / 2);
  if (DATA.snap) for (const s of Object.values(cam)) s.v = s.goal; // a still picture: no waiting for the bag to come down
  for (const f of fingers.values()) f.speed *= Math.exp(-dt * 7);
  for (let i = 0; i < 4; i++) physics(dt / 4);
  if (screen === "open" && alive.some((i) => cells[i * 4 + 2] < 1)) { for (const i of alive) cells[i * 4 + 2] = Math.min(1, cells[i * 4 + 2] + dt * .7); R.cells(cells); } // the last crumbs melt in by themselves
  if (cracky() && fingers.size) { crackShell(dt); story(); }
  sound?.knead(fingers.size || speed > .05 ? speed * 1.6 : 0, cracky() ? progress : .12, dt, cracky());
  const mix = MIX.map((m) => +g.mix.includes(m)), lin = (hex) => rgb(hex).map((v) => (v / 255) ** 2.2), uView = [cam.x.v, cam.y.v, cam.z.v];
  const wax = Math.min(1, g.coats), wet = Math.max(0, Math.min(1, dip.held * 1.5));
  R.draw(pos, { uGoo: lin(GOO[g.goo]), uView, uMix: mix, uWax: wax, uDip: wet, uLayers: g.coats / 5, uMush: cracky() ? progress : 0, uTime: time },
    { uTime: time, uBag: cam.bag.v, uGrip: cam.load.v * .6 + progress, uPot: Math.max(0, cam.pot.v), uGlow: cam.glow.v, uSplash: dip.splash, uStir: dip.stir, uView, uBroth: lin(SHELL[g.shell]), uMix: mix });
}
const R = makeRenderer();
if (!R) { panel.append(el("p", {}, "这里打不开捏捏（缺少 WebGL2）。在微信里请点右上角 ···，选“在浏览器打开”。")); return; }
root.classList.toggle("page", !FRAMED && !DATA.snap); root.classList.toggle("snap", !!DATA.snap); // snap: the picture for WeChat
$("sq-shelf").onclick = openGallery; $("sq-shelf").prepend(svg(ICON.shelf));
resculpt(); freshShell(); go(screen); if (DATA.mode === "gallery") openGallery(); boing(.5); requestAnimationFrame(frame);
if (GIFT) document.title = `${who.to || "嗨"}，拆一颗圣诞捏捏`; // WeChat shows this on the card when the page is forwarded
if (DATA.snap && DATA.link) setTimeout(async () => { const src = (await poster(DATA.link)).toDataURL("image/jpeg", .92); document.body.replaceChildren(el("img", { id: "sq-poster", src })); }, 1500); // the script reads it out of the page
