/* ======================== GALLERY: a shelf of squishies, your own and the ones friends sent ======================== */
/**
 * [INPUT]: DATA.shelf (put in by the script, for Linger cards) and this browser's storage
 * [OUTPUT]: keep() / isKept() / openGallery() / leave(), and `home`, the unfinished work set aside during a visit
 * [POS]: sits between sound.js and game.js; the game asks it for the shelf, it asks the game to show one squishy
 */
const SHELF_KEY = "squishy-gallery", SHELF_MAX = 60;
/** Browsers keep the shelf. A Linger card has no storage, so there the agent keeps it in a file. */
const store = (() => { try { localStorage.setItem(`${SHELF_KEY}-test`, "1"); localStorage.removeItem(`${SHELF_KEY}-test`); return localStorage; } catch { return null; } })();
let session = [], home = null;
const entry = (x = {}) => { const { name, why, pic, ...gift } = clean(x.gift); return { got: !!x.got, local: !!x.local, to: text(x.to, 30), from: text(x.from, 30), gift }; };
const sameAs = (a) => { const key = JSON.stringify(a); return (b) => JSON.stringify(b) === key; };
function shelf() {
  let saved = []; try { saved = JSON.parse(store?.getItem(SHELF_KEY) || "[]"); } catch { /* a damaged shelf reads as empty */ }
  const all = [...session, ...(Array.isArray(saved) ? saved : []), ...(Array.isArray(DATA.shelf) ? DATA.shelf : [])].map(entry);
  return all.filter((x, i) => all.findIndex(sameAs(x)) === i);
}
function write(list) { try { store.setItem(SHELF_KEY, JSON.stringify(list)); return true; } catch { return false; } }

/** What is on the table right now, as one shelf entry. */
const current = () => entry({ got: receiving, local, to: who.to.trim(), from: who.from.trim(), gift: { ...g, note: one(g.note) } });
const isKept = () => shelf().some(sameAs(current()));
function keep() {
  const item = current(), list = shelf();
  if (list.some(sameAs(item))) return;
  if (list.length >= SHELF_MAX) { toast("Your shelf is full", "Take one down to make room."); return; }
  if (store && !write([item, ...list])) { toast("Could not keep it", "This browser is out of space."); return; }
  if (!store) session.unshift(item);
  wake(); sound?.layer(); tags(); $("sq-count").textContent = list.length + 1; flyToShelf(); // no show(): it would replay the note
  if (FRAMED) keepForGood();
}
const keepForGood = () => giveOrder("Please keep this Christmas squishy in my gallery:", "On your shelf!", "Paste it into the chat to keep it for good.");

/** The kept squishy hops up and lands on the shelf button. */
function flyToShelf() {
  const a = over.getBoundingClientRect(), b = $("sq-shelf").getBoundingClientRect(), pic = paintThumb(THUMB.whole(g));
  pic.className = "fly"; pic.style.setProperty("--x", `${b.left + b.width / 2 - a.left - a.width / 2}px`); pic.style.setProperty("--y", `${b.top + b.height / 2 - a.top - a.height * .45}px`);
  pic.onanimationend = () => { pic.remove(); $("sq-shelf").classList.add("got"); sound?.plop(); }; $("sq-shelf").onanimationend = () => $("sq-shelf").classList.remove("got");
  over.parentElement.append(pic); // not in `over`: a message there would sweep it away
}

const giver = (x) => (x.got ? `From: ${x.from || "a friend"}` : x.to ? `Made by you, for ${x.to}` : "Made by you");
function takeDown(e, item) {
  const b = e.currentTarget;
  if (!b.classList.contains("sure")) { b.classList.add("sure"); b.ariaLabel = b.title = "Take it down for good?"; return; }
  write(shelf().filter((x) => !sameAs(item)(x))); openGallery(); show();
}
function openGallery() {
  $("sq-gallery")?.remove(); fingers.clear();
  const items = shelf(), slot = (x) => { const tip = giver(x); return el("div", { className: "slot" },
    el("button", { type: "button", className: "piece", ariaLabel: tip, onclick: () => visit(x) }, paintThumb(THUMB.whole(x.gift)), el("span", { className: `who ${x.got ? "got" : ""}` }, tip)),
    store ? round("bin", "Take it down", (e) => takeDown(e, x), { className: "down" }) : null); };
  root.append(el("div", { id: "sq-gallery", className: "gallery", role: "dialog", ariaLabel: "Gallery" },
    el("div", { className: "top" }, el("h2", {}, "Gallery"), DATA.mode === "gallery" ? null : round("close", "Close", closeGallery)),
    el("div", { className: "shelves" }, ...items.map(slot), ...Array.from({ length: Math.max(9, Math.ceil(items.length / 3) * 3) - items.length }, () => el("div", { className: "slot" }))), // whole boards, never a stub
    items.length ? null : el("p", { className: "bare" }, "Your shelf is waiting for its first squishy.")));
}
function closeGallery() { $("sq-gallery")?.remove(); }

/** Take one off the shelf and squeeze it. The work in progress waits in `home`. */
function visit(item) {
  home ??= { g, who: { ...who }, screen, local, receiving };
  g = clean(item.gift); Object.assign(who, { to: item.to, from: item.from, email: "" }); local = item.local; receiving = false;
  closeGallery(); resculpt(); go("test");
}
function leave() {
  const back = home; home = null;
  g = back.g; Object.assign(who, back.who); local = back.local; receiving = back.receiving;
  resculpt(); freshShell(); go(back.screen); openGallery();
}
