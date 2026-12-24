/* ======================== SOUND: thin wax breaking, sticky goo, and a quiet music box. All synthesised. ======================== */
/** ctx may be an OfflineAudioContext, so the mix can be measured. */
function makeSound(ctx) {
  const rand = (a, b) => a + Math.random() * (b - a), now = () => ctx.currentTime;
  const gain = (v, to) => { const g = ctx.createGain(); g.gain.value = v; g.connect(to); return g; };
  const filter = (type, f, q, to) => { const n = ctx.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = q; n.connect(to); return n; };
  const buffer = (sec, fill) => { const b = ctx.createBuffer(1, Math.ceil(sec * ctx.sampleRate), ctx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = fill(i / ctx.sampleRate); return b; };
  const room = (sec, wet, to) => { const c = ctx.createConvolver(); c.buffer = buffer(sec, (t) => rand(-1, 1) * Math.exp(-t * 6 / sec)); c.connect(gain(wet, to)); return c; };
  const white = buffer(1, () => rand(-1, 1)); let b0 = 0; const brown = buffer(2, () => (b0 = b0 * .985 + rand(-1, 1) * .12));

  /* ---- hands: the goo passes one warm low-pass; only the wax is allowed to be bright ---- */
  const press = ctx.createDynamicsCompressor(); press.threshold.value = -20; press.ratio.value = 4; press.connect(ctx.destination);
  const fx = gain(1, press), warm = filter("lowpass", 3900, .3, gain(.36, fx)); // goo sits well under the wax
  warm.connect(room(.22, .16, fx));
  const loop = (buf, to) => { const s = ctx.createBufferSource(); s.buffer = buf; s.loop = true; s.connect(to); s.start(); return s; };
  const air = gain(.05, warm); // the two noise loops read as wind when loud: keep them barely there
  const goo = gain(0, air), gooTone = filter("lowpass", 260, 1.5, goo); loop(brown, gooTone);
  const suck = gain(0, air), suckTone = filter("bandpass", 520, 3.2, suck); loop(white, suckTone);
  const burst = (type, f, q, v, sec, at, to = warm) => { const s = ctx.createBufferSource(), g = gain(0, to), n = filter(type, f, q, g); s.buffer = white; g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(v, at + .003); g.gain.exponentialRampToValueAtTime(.0008, at + sec); s.connect(n); s.start(at, rand(0, .8), sec + .02); };
  const tone = (f0, f1, v, sec, at, to = warm) => { const o = ctx.createOscillator(), g = gain(0, to); o.frequency.setValueAtTime(f0, at); o.frequency.exponentialRampToValueAtTime(f1, at + sec); g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(v, at + Math.min(.008, sec * .3)); g.gain.exponentialRampToValueAtTime(.0008, at + sec); o.connect(g); o.start(at); o.stop(at + sec + .02); };

  /* ---- wax: no noise beds, only grains a few milliseconds long. Many tiny ones read as crisp; a loud steady one reads as harsh ---- */
  const wax = ctx.createDynamicsCompressor(); wax.threshold.value = -16; wax.ratio.value = 5; wax.attack.value = .001; wax.release.value = .06; wax.connect(fx);
  const crisp = filter("highshelf", 9500, .7, wax); crisp.gain.value = 3; crisp.connect(room(.09, .1, wax));
  /** One flake snapping: a handful of stiff little modes that die at once. size 0 = crumb, 1 = plate. */
  const flake = (size) => {
    const modes = Array.from({ length: 7 }, () => [rand(1700, 5200) + (1 - size) * rand(800, 9000), rand(.0005, .0013) * (1 + 1.6 * size), rand(.4, 1), rand(0, 6.28)]);
    return buffer(.03, (t) => Math.min(1, t / .00015) * (modes.reduce((s, [f, d, v, p]) => s + v * Math.sin(6.2832 * f * t + p) * Math.exp(-t / d), 0) * .3 + rand(-1, 1) * .8 * Math.exp(-t / (.0006 + .0011 * size))));
  };
  const CRUMB = Array.from({ length: 28 }, () => flake(rand(0, .45))), PLATE = Array.from({ length: 14 }, () => flake(rand(.6, 1)));
  const snap = (bank, v, at) => { const s = ctx.createBufferSource(); s.buffer = bank[Math.floor(Math.random() * bank.length)]; s.playbackRate.value = rand(.8, 1.25); s.connect(gain(v, crisp)); s.start(at); };
  const small = () => Math.min(1, .1 * Math.random() ** -.62); // real cracking: mostly whispers, now and then a proper snap
  const bubble = (v = .2, at = now()) => { const f = rand(150, 420); tone(f, f * rand(1.4, 2.1), v, rand(.03, .075), at); };

  /* ---- music box ---- */
  const music = gain(0, ctx.destination), hall = room(2.6, .5, music), bell = filter("lowpass", 3200, .2, music); bell.connect(hall);
  const pluck = (midi, v, sec, at) => { const f = 440 * 2 ** ((midi - 69) / 12); tone(f, f, v, sec, at, bell); tone(f * 2, f * 2, v * .3, sec * .6, at, bell); tone(f * 4.02, f * 4.02, v * .06, sec * .2, at, bell); };
  let playing = false, tune = 0, next = 0;
  /** Queue one carol at a time, a little ahead of the clock. */
  function feed() {
    if (!playing || next > now() + 1.5) return;
    const { beat, notes, chords, bar, pickup = 0 } = CAROLS[tune++ % CAROLS.length]; let t = Math.max(next, now() + .15);
    chords.split(" ").forEach((c, i) => CHORD[c].forEach((m, k) => pluck(m, .11, 2.4, t + (i * bar + pickup + k * bar / 3) * beat)));
    for (const [m, len] of notes) { if (m) pluck(m, .3, Math.max(1.2, len * beat * 1.6), t); t += len * beat; }
    next = t + beat * 2;
  }
  return {
    /** Continuous goo: speed of the body 0..1, how broken the shell is 0..1; waxed: is there a shell at all. */
    knead(speed, mush, dt, waxed = true) {
      const rate = waxed ? Math.min(1, speed) * (12 + 85 * Math.min(1, mush * 3)) : 0; // loose flakes keep rubbing in the goo
      for (let n = rate * dt + Math.random(); n >= 1; n--) snap(CRUMB, small() * .5, now() + rand(0, .02));
      goo.gain.setTargetAtTime(Math.min(1, speed) * (.2 + .16 * mush), now(), .05); gooTone.frequency.setTargetAtTime(190 + 260 * speed, now(), .08);
      suck.gain.setTargetAtTime(Math.min(1, speed) * (.12 + .75 * mush), now(), .04); suckTone.frequency.setTargetAtTime(330 + 620 * speed + rand(-90, 90), now(), .05);
      if (Math.random() < speed * (3 + 16 * mush) * dt) bubble(.1 + .16 * mush);
    },
    /** Wax giving way: one clean snap, crumbs trailing off behind it, a soft body under both. Thicker wax snaps lower and longer. */
    crackle(k, layers = 1) {
      const t = now(); snap(PLATE, .3 + .4 * k, t);
      for (let i = 0, n = 3 + Math.round(k * 7) + layers; i < n; i++) snap(Math.random() < .2 ? PLATE : CRUMB, small() * (.55 + .45 * k), t + .012 - Math.log(1 - Math.random()) * (.05 + .012 * layers));
      if (Math.random() < .35) tone(rand(150, 240), 80, .1 + .03 * layers, .04, t);
    },
    bubble,
    touch() { tone(115, 58, .3, .11, now()); burst("lowpass", 500, 1, .4, .06, now()); },
    /** Sticky fingers coming off. */
    peel(mush) { let t = now(); for (let i = 0; i < 4 + 9 * mush; i++) { t += .05 * .86 ** i + rand(0, .008); burst("bandpass", rand(500, 1500), 2.2, 1.3 * (.4 + mush), .014, t); } tone(180, 420, .2 * (.3 + mush), .09, t); },
    plop() { tone(320, 85, .5, .16, now()); for (let i = 0; i < 7; i++) bubble(.2, now() + .06 + i * rand(.03, .07)); },
    pour() { for (let i = 0; i < 12; i++) burst("bandpass", rand(1600, 3000), 1.5, .13, .02, now() + i * .022 + rand(0, .02)); },
    layer() { [79, 84].forEach((m, i) => tone(440 * 2 ** ((m - 69) / 12), 440 * 2 ** ((m - 69) / 12), .14, .5, now() + i * .09)); },
    effects(on) { fx.gain.setTargetAtTime(on ? 1 : 0, now(), .03); },
    music(on) { music.gain.setTargetAtTime(on ? .3 : 0, now(), .5); if (on && !playing) next = 0; playing = playing || on; },
    feed,
  };
}
/** Public-domain carols: Silent Night (1818), O Tannenbaum (trad.), Jingle Bells (1857). [midi, beats] */
const seq = (s) => s.trim().split(/\s+/).map((x) => x.split(":").map(Number));
const CHORD = { C: [48, 55, 64], F: [53, 60, 69], G: [43, 55, 62], D: [50, 57, 66] };
const CAROLS = [
  { beat: .36, bar: 6, chords: "C C C C G G C C F F C C F F C C G G C C C G C C", notes: seq("67:3 69:1 67:2 64:6 67:3 69:1 67:2 64:6 74:4 74:2 71:6 72:4 72:2 67:6 69:4 69:2 72:3 71:1 69:2 67:3 69:1 67:2 64:6 69:4 69:2 72:3 71:1 69:2 67:3 69:1 67:2 64:6 74:4 74:2 77:3 74:1 71:2 72:6 76:6 72:3 67:1 64:2 67:3 65:1 62:2 60:6 0:6") },
  { beat: .68, bar: 3, pickup: 1, chords: "C C G C C C G C C G G C C C G C", notes: seq("67:1 72:.75 72:.25 72:1 74:1 76:.75 76:.25 76:1.5 76:.5 74:.5 76:.5 77:1 71:1 74:1 72:1 67:1 72:.75 72:.25 72:1 74:1 76:.75 76:.25 76:1.5 76:.5 74:.5 76:.5 77:1 71:1 74:1 72:1 0:.5 79:.5 79:.5 76:.5 81:1.5 79:.5 79:.5 77:.5 77:1.5 77:.5 77:.5 74:.5 79:1.5 77:.5 77:.5 76:.5 76:1 67:1 72:.75 72:.25 72:1 74:1 76:.75 76:.25 76:1.5 76:.5 74:.5 76:.5 77:1 71:1 74:1 72:2") },
  { beat: .46, bar: 4, chords: "C C C C F C D G C C C C F C G C", notes: seq("76:1 76:1 76:2 76:1 76:1 76:2 76:1 79:1 72:1.5 74:.5 76:4 77:1 77:1 77:1.5 77:.5 77:1 76:1 76:1 76:.5 76:.5 76:1 74:1 74:1 76:1 74:2 79:2 76:1 76:1 76:2 76:1 76:1 76:2 76:1 79:1 72:1.5 74:.5 76:4 77:1 77:1 77:1.5 77:.5 77:1 76:1 76:1 76:.5 76:.5 79:1 79:1 77:1 74:1 72:4") },
];
