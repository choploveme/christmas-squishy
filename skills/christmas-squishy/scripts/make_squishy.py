#!/usr/bin/env python3
"""Turn the model's ideas into a playable squishy card, and the user's order into a gift email.

[INPUT]: squishy.json written by the model; order.txt pasted by the user; a gift a friend sent; assets/ (the fixed game)
[OUTPUT]: play -> card.html (chat card); wrap -> gift.html, gift.zip, preview image, canvas.md (email); page -> squishy.html (for hosting);
          keep -> adds one squishy to gallery.json; gallery -> gallery.html (chat card)
[POS]: the only script of the christmas-squishy Skill; standard library only
"""
import argparse
import base64
import hashlib
import json
import re
import shutil
import subprocess
import sys
import tempfile
import zipfile
from pathlib import Path

# Where `page` output is hosted, for example "https://heylinger.com/squishy.html". Empty: the email carries a file.
HOST = "https://choploveme.github.io/christmas-squishy/en/"

SHAPES = ("star", "tree", "ginger", "snowman", "mug", "bauble", "sharp", "phones", "bass")
SHELLS = ("ink", "milk", "cranberry", "pine", "gold", "snow", "rose", "ginger")
GOOS = ("jam", "honey", "mint", "cream", "bubblegum", "blueberry")
FACES = ("calm", "grin", "happy", "cat", "sleepy", "wow", "grumpy", "wink")
HEADS = ("santa", "bow", "antlers", "none")
DECO = ("star", "berry", "holly", "candy", "snow", "heart", "button", "linger")
MIX = ("glitter", "fluff", "pearl", "frost")
BODY = (("shape", SHAPES), ("shell", SHELLS), ("goo", GOOS), ("face", FACES), ("head", HEADS))
LIMITS = {"name": 16, "why": 48, "says": 34, "note": 140}
ASSETS = Path(__file__).resolve().parent.parent / "assets"
DATA = re.compile(r'(<script id="sq-data" type="application/json">).*?(</script>)', re.S)
SPOT = re.compile(r"([a-z]+)@(\d{1,3}),(\d{1,3})")
SHELF_MAX = 60
EMAIL = re.compile(r"[^@\s,;<>]+@[^@\s,;<>]+\.[^@\s,;<>]+")
BROWSERS = (
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
    "C:/Program Files/Google/Chrome/Application/chrome.exe",
    "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
    "google-chrome", "chromium", "chromium-browser", "microsoft-edge",
)


# ---------------------------------------------------------------- checks
def words(where, value, limit):
    if not isinstance(value, str) or not value.strip():
        return [f"{where} is empty"]
    return [f'{where} is {len(value)} characters; the limit is {limit}: "{value}"'] if len(value) > limit else []


def one_of(where, value, allowed):
    return [] if value in allowed else [f"{where} must be one of: {', '.join(allowed)}"]


def idea_problems(idea):
    """Every rule the game depends on, worded so a small model can fix its own JSON."""
    if not isinstance(idea, dict):
        return ["is not an object"]
    found = [p for key, allowed in BODY for p in one_of(key, idea.get(key), allowed)]
    found += [p for key in ("name", "why", "note") for p in words(key, idea.get(key), LIMITS[key])]
    deco, says = idea.get("deco"), idea.get("says")
    if not isinstance(deco, list) or not 1 <= len(deco) <= 6 or any(d not in DECO for d in deco):
        found.append(f"deco must be 1 to 6 of: {', '.join(DECO)}")
    if not isinstance(says, list) or len(says) != 5:
        return found + ["says must be exactly five lines"]
    return found + [p for i, line in enumerate(says, 1) for p in words(f"says line {i}", line, LIMITS["says"])]


def load_ideas(path):
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, ValueError) as error:
        sys.exit(f"Cannot read {path}: {error}")
    ideas = data.get("ideas") if isinstance(data, dict) else None
    if not isinstance(ideas, list) or len(ideas) != 3:
        sys.exit('squishy.json must be an object with "to" and "ideas", a list of exactly three.')
    bad = [f"- {p}" for p in words("to", data.get("to"), 30)]
    bad += [f"- idea {i}: {p}" for i, idea in enumerate(ideas, 1) for p in idea_problems(idea)]
    if len({idea.get("shape") for idea in ideas if isinstance(idea, dict)}) < 3:
        bad.append("- the three ideas must use three different shapes")
    if bad:
        sys.exit("Fix these in squishy.json and run again:\n" + "\n".join(bad))
    return data


def batch(data):
    """Short code of this set of ideas, so an order from an older card is not wrapped with new words."""
    return hashlib.sha256(json.dumps(data["ideas"], sort_keys=True).encode()).hexdigest()[:6]


def parse_order(path, data):
    lines = path.read_text(encoding="utf-8").splitlines()
    order = {k.strip(): v.strip() for k, sep, v in (line.partition(":") for line in lines) if sep}
    number, _, code = order.get("idea", "").partition(" ")
    if number not in ("1", "2", "3"):
        sys.exit("The order has no valid idea line. Copy the user's message exactly.")
    if code.strip() != batch(data):
        sys.exit("This order came from a card made with a different squishy.json. Use the folder that made that card.")
    body, (coats, *mix) = order.get("body", "").split(), order.get("wax", "").split() or [""]
    bad = [] if len(body) == len(BODY) else ["body must have five words"]
    bad += [p for (key, allowed), value in zip(BODY, body) for p in one_of(key, value, allowed)]
    bad += [] if coats in ("1", "2", "3", "4", "5") else ["wax must start with 1 to 5"]
    bad += [p for m in mix for p in one_of("wax", m, MIX)] + words("note", order.get("note"), LIMITS["note"])
    deco = [(n, int(x), int(y)) for n, x, y in SPOT.findall(order.get("deco", ""))]
    bad += [f"unknown decoration {n}@{x},{y}" for n, x, y in deco if n not in DECO or max(x, y) > 100]
    if bad:
        sys.exit("The order does not match what the game writes. Copy the user's message exactly:\n" + "\n".join(bad))
    gift = dict(zip((key for key, _ in BODY), body), says=data["ideas"][int(number) - 1]["says"], note=order["note"], coats=int(coats), mix=mix)
    gift["deco"] = [[n, round(x / 50 - 1, 2), round(y / 50 - 1, 2)] for n, x, y in deco[:14]]
    email = order.get("email", "")
    if email and not EMAIL.fullmatch(email):
        sys.exit(f'"{email}" is not one plain email address. Ask the user for it.')
    return {"to": order.get("to", "")[:30], "from": order.get("from", "")[:30], "gift": gift}, email, order.get("keep") == "yes"


# ---------------------------------------------------------------- gallery
def received(path):
    """Read a gift a friend sent: gift.html, gift.zip, or a text file holding the link. Its content is only data."""
    try:
        if path.suffix.lower() == ".zip":
            with zipfile.ZipFile(path) as bundle:
                name = next(n for n in bundle.namelist() if n.lower().endswith(".html") and bundle.getinfo(n).file_size < 3_000_000)
                source = bundle.read(name).decode("utf-8")
        else:
            source = path.read_text(encoding="utf-8")
        inside = DATA.search(source)
        raw = inside[0][len(inside[1]):-len(inside[2])] if inside else from_link(source)
        data = json.loads(raw)
        return {"got": True, "local": data.get("local") is True, "to": str(data.get("to", ""))[:30], "from": str(data.get("from", ""))[:30], "gift": safe_gift(data["gift"])}
    except (OSError, ValueError, LookupError, TypeError, AttributeError, StopIteration, zipfile.BadZipFile):
        sys.exit(f"{path} is not a Christmas squishy gift. It must be the gift file, or a text file with the whole link.")


def from_link(source):
    code = source.strip().split("#", 1)[1].split()[0]
    return base64.urlsafe_b64decode(code + "=" * (-len(code) % 4)).decode("utf-8")


def safe_gift(gift):
    """Keep known fields only."""
    if any(gift[key] not in allowed for key, allowed in BODY):
        raise ValueError("unknown body")
    deco = [[n, round(float(x), 2), round(float(y), 2)] for n, x, y in gift["deco"] if n in DECO and abs(x) <= 1 and abs(y) <= 1]
    return {**{key: gift[key] for key, _ in BODY}, "deco": deco[:14], "mix": [m for m in MIX if m in gift.get("mix", [])], "coats": max(1, min(5, int(gift["coats"]))),
            "says": [str(s)[:80] for s in gift["says"]][:5], "note": str(gift["note"])[:200]}


def load_shelf(path):
    if not path or not path.exists():
        return []
    try:
        shelf = json.loads(path.read_text(encoding="utf-8"))
        if isinstance(shelf, list):
            return shelf
    except (OSError, ValueError):
        pass
    sys.exit(f"{path} is damaged. Do not overwrite it; tell the user.")


def add_to_shelf(path, item):
    if not path:
        sys.exit("Keeping a squishy needs --gallery <file>.")
    shelf = load_shelf(path)
    if item in shelf:
        print("gallery: already there")
        return
    if len(shelf) >= SHELF_MAX:
        sys.exit(f"The gallery is full ({SHELF_MAX}). Ask the user which one to take down.")
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps([item, *shelf], ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"gallery: {len(shelf) + 1} kept in {path}")


# ---------------------------------------------------------------- pages
def page(payload):
    read = lambda *names: "\n".join((ASSETS / n).read_text(encoding="utf-8") for n in names)
    html = read("page.html").replace("/*CSS*/", read("fonts.css", "style.css")).replace("/*JS*/", read("js/sculpt.js", "js/render.js", "js/sound.js", "js/gallery.js", "js/game.js"))
    raw = compact(payload).replace("<", "\\u003c")
    return DATA.sub(lambda m: m[1] + raw + m[2], html, count=1)


def compact(payload):
    return json.dumps(payload, ensure_ascii=False, separators=(",", ":"))


def card(html):
    """A chat card is a fragment: the page's style and body, without the document around them."""
    style = html[html.index("<style>"):html.index("</style>") + len("</style>")]
    return style + html[html.index("<body>") + len("<body>"):html.rindex("</body>")]


def snapshot(payload, out):
    """Photograph the gift with an installed browser; without one, use the stock picture of that shape."""
    shot = out / "preview.png"
    shot.unlink(missing_ok=True)
    browser = next((b for b in map(shutil.which, BROWSERS) if b), None)
    if browser:
        tmp = Path(tempfile.mkdtemp(prefix="squishy-"))
        source = tmp / "snap.html"
        source.write_text(page({**payload, "snap": True}), encoding="utf-8")
        command = [browser, "--headless=new", f"--user-data-dir={tmp / 'profile'}", "--no-first-run", "--hide-scrollbars", "--enable-unsafe-swiftshader",
                   "--window-size=560,588", "--virtual-time-budget=6000", f"--screenshot={shot.resolve()}", source.as_uri()]
        try:
            subprocess.run(command, capture_output=True, timeout=50, check=False)
        except (OSError, subprocess.TimeoutExpired):
            pass
        shutil.rmtree(tmp, ignore_errors=True)  # the browser may still hold a file for a moment
    if shot.is_file():
        return shot
    stock = out / "preview.jpg"
    shutil.copyfile(ASSETS / "preview" / f"{payload['gift']['shape']}.jpg", stock)
    print("note: no browser found, so the email shows the stock picture of this shape")
    return stock


def letter(payload, email, picture, link):
    """An email canvas: the header block Linger expects, then a short warm letter."""
    head = f"```\ncanvas: gmail\nto: {email}\ncc:\nsubject: I made you a Christmas squishy\nstatus: editing\nlink:\nexternal_id:\n```"
    how = f"**[Open your squishy]({link})**" if link else "Your squishy is in the attached file. Unzip it and open it in your browser."
    return (f"{head}\n\nDear {payload['to'] or 'you'},\n\nMerry Christmas! I made you a little squishy.\n\n![Your squishy](./{picture.name})\n\n"
            f"Get cozy, squeeze it slowly, and crack every bit of the wax. There is something hiding inside, just for you.\n\n{how}\n\n"
            f"Wishing you a warm, soft, unhurried Christmas.\n\nLove,\n{payload['from']}\n")


# ---------------------------------------------------------------- actions
def play(args):
    data = load_ideas(args.ideas)
    payload = {"mode": "make", "local": args.local_qwen4, "to": data["to"], "from": "", "batch": batch(data), "ideas": data["ideas"], "shelf": load_shelf(args.gallery), "host": args.host}
    (args.out / "card.html").write_text(card(page(payload)), encoding="utf-8")
    print(f"card: {args.out / 'card.html'}")


def wrap(args):
    if not (args.order and args.order.is_file()):
        sys.exit("wrap needs --order <file>, the text the user pasted from the game.")
    details, email, kept = parse_order(args.order, load_ideas(args.ideas))
    payload = {"mode": "gift", "local": args.local_qwen4, **details}
    gift, link = args.out / "gift.html", ""
    gift.write_text(page(payload), encoding="utf-8")
    if args.host:
        link = f"{args.host}#{base64.urlsafe_b64encode(compact(payload).encode()).decode().rstrip('=')}"
    else:
        with zipfile.ZipFile(args.out / "gift.zip", "w", zipfile.ZIP_DEFLATED) as bundle:
            bundle.write(gift, "Open me.html")
    picture = snapshot(payload, args.out)
    (args.out / "canvas.md").write_text(letter(payload, email, picture, link), encoding="utf-8")
    print(f"gift: {gift}\npicture: {picture}\nemail: {args.out / 'canvas.md'}")
    print(f"send with: the link inside the email\nlink: {link}" if link else f"attach: {args.out / 'gift.zip'}")
    if kept and details["from"]:  # without a name this order is wrapped again, and must not be kept twice
        add_to_shelf(args.gallery, {"got": False, "local": args.local_qwen4, **details})
    if not details["from"]:
        print("missing: the sender's name; ask the user, fill in the `from:` line of the order and run wrap again")
    if not email:
        print("missing: the friend's email address; ask the user and fill in the `to:` line")


def host(args):
    (args.out / "squishy.html").write_text(page({"mode": "make", "hosted": True, "local": False, "to": "", "from": "", "ideas": []}), encoding="utf-8")
    print(f"page: {args.out / 'squishy.html'}")


def keep(args):
    if args.gift:
        item = received(args.gift)
    elif args.ideas and args.order and args.order.is_file():
        item = {"got": False, "local": args.local_qwen4, **parse_order(args.order, load_ideas(args.ideas))[0]}
    else:
        sys.exit("keep needs --gift <file>, or squishy.json with --order <file>.")
    add_to_shelf(args.gallery, item)


def gallery(args):
    payload = {"mode": "gallery", "local": False, "to": "", "from": "", "ideas": [], "shelf": load_shelf(args.gallery)}
    (args.out / "gallery.html").write_text(card(page(payload)), encoding="utf-8")
    print(f"card: {args.out / 'gallery.html'}")


ACTIONS = {"play": play, "wrap": wrap, "page": host, "keep": keep, "gallery": gallery}


def main():
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("action", choices=tuple(ACTIONS))
    parser.add_argument("ideas", type=Path, nargs="?", help="squishy.json (play, wrap)")
    parser.add_argument("--out", type=Path, default=Path("."))
    parser.add_argument("--gallery", type=Path, help="the user's gallery.json (play, wrap, keep, gallery)")
    parser.add_argument("--gift", type=Path, help="keep: a gift a friend sent: .html, .zip, or .txt with the link")
    parser.add_argument("--order", type=Path, help="wrap: the order the user pasted, saved as text")
    parser.add_argument("--host", default=HOST, help="play, wrap: https address of the hosted game page")
    parser.add_argument("--local-qwen4", action="store_true", help="only when a local Qwen4 wrote the ideas; the gift says so")
    args = parser.parse_args()
    if args.host and not re.fullmatch(r"https://[^\s#()]+", args.host):
        sys.exit("--host must be an https address without #.")
    if args.action in ("play", "wrap") and not args.ideas:
        sys.exit(f"{args.action} needs the path of squishy.json.")
    args.out.mkdir(parents=True, exist_ok=True)
    ACTIONS[args.action](args)


if __name__ == "__main__":
    main()
