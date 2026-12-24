#!/usr/bin/env python3
"""d-make-intro: narrated explainer videos in one house style. Everything runs on this machine.

  python intro.py setup            once: private environment, voice model, fonts (about 1.6 GB on disk, takes a minute or two)
  python intro.py voice  DIR       script.json -> narration, word times (cues.js), subtitles
  python intro.py stills DIR [T..] contact sheet at the key moments and camera moves (or at T seconds) + picture warnings + private names
  python intro.py render DIR       all frames, final mp4, checks on the finished file; refuses while anything private is in it
      --replace                    allow render to overwrite an existing video

DIR holds script.json and scene.js; working files go to DIR/work.
Every video is public: "public" in script.json clears each name from code or host with the public page that shows it.
"""
import base64, hashlib, json, os, pathlib, re, shutil, subprocess, sys, time, urllib.request

# ---- the house style. Same in every video: do not change per project.
VOICE, SPEED, LANG = "af_heart", 1.12, "en-us"
LEAD, GAP, HOLD = 0.35, 0.18, 1.08            # seconds: before the first word, between lines, after the last
SHORTEST, LONGEST = 14.0, 18.5                # seconds, whole video; "target" in script.json replaces them (0.9 to 1.2 x)
LUFS, PEAK = -16, -1.5
W, H, FPS, WORKERS = 1920, 1080, 60, 4

HERE = pathlib.Path(__file__).resolve().parent
HOME = pathlib.Path(os.environ.get("D_MAKE_INTRO_HOME") or pathlib.Path.home() / ".cache" / "d-make-intro")
VENV = HOME / "venv"
PY = VENV / ("Scripts/python.exe" if os.name == "nt" else "bin/python")
PINS = ["kokoro-onnx==0.4.7", "onnxruntime==1.32.0", "soundfile==0.14.0", "faster-whisper==1.2.1", "playwright==1.58.0"]
KOKORO = "https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/"
GFONTS = "https://raw.githubusercontent.com/google/fonts/ba5b6e57f9ba58c967fbe54dafb5eaa12fcc77c9/ofl/"
FILES = {
    "kokoro.onnx": (KOKORO + "kokoro-v1.0.onnx", "7d5df8ecf7d4b1878015a32686053fd0eebe2bc377234608764cc0ef3636a6c5"),
    "voices.bin": (KOKORO + "voices-v1.0.bin", "bca610b8308e8d99f32e6fe4197e7ec01679264efed0cac9140fe9c29f1fbf7d"),
    "Inter.ttf": (GFONTS + "inter/Inter%5Bopsz%2Cwght%5D.ttf", "29160a80ff49ddcab2c97711247e08b1fab27a484a329ce8b813d820dc559031"),
    "JetBrainsMono.ttf": (GFONTS + "jetbrainsmono/JetBrainsMono%5Bwght%5D.ttf", "48715a42ec242c21e9f02692891e147d022299a52e48d5e413e1a942193ffeda"),
}
WHISPER, WHISPER_REV = "Systran/faster-whisper-base.en", "3d3d5dee26484f91867d81cb899cfcf72b96be6c"


def die(msg):
    sys.exit("STOP: " + msg)


def run(cmd, **kw):
    r = subprocess.run([str(c) for c in cmd], capture_output=True, text=True, encoding="utf-8", errors="replace", **kw)
    if r.returncode:
        die(f"{pathlib.Path(str(cmd[0])).name} failed: {(r.stderr or r.stdout)[-900:]}")
    return r


# ---------------------------------------------------------------- setup
def sha(p):
    h = hashlib.sha256()
    with open(p, "rb") as f:
        for b in iter(lambda: f.read(1 << 20), b""):
            h.update(b)
    return h.hexdigest()


def setup():
    from concurrent.futures import ThreadPoolExecutor
    for tool in ("ffmpeg", "ffprobe"):
        shutil.which(tool) or die(f"{tool} is not on PATH; install FFmpeg first")
    HOME.mkdir(parents=True, exist_ok=True)

    def fetch(item):
        name, (url, want) = item
        p = HOME / name
        if p.exists() and sha(p) == want:
            return f"{name} ok"
        tmp = p.with_suffix(".part")
        with urllib.request.urlopen(url, timeout=60) as r, open(tmp, "wb") as f:
            shutil.copyfileobj(r, f, 1 << 20)
        if sha(tmp) != want:
            tmp.unlink()
            raise SystemExit(f"STOP: checksum of {name} does not match; nothing was kept")
        tmp.replace(p)
        return f"{name} downloaded"

    def env():
        if not PY.exists():
            run([sys.executable, "-m", "venv", VENV])
        run([PY, "-m", "pip", "install", "-q", "--disable-pip-version-check", "--only-binary=:all:", *PINS])
        run([PY, "-m", "playwright", "install", "chromium"])
        run([PY, __file__, "_whisper"])
        return "environment ok"

    with ThreadPoolExecutor(5) as ex:
        jobs = [ex.submit(env)] + [ex.submit(fetch, i) for i in FILES.items()]
        for j in jobs:
            print(j.result(), flush=True)
    print(f"ready: {HOME}")


def whisper(local=True):
    from faster_whisper import WhisperModel
    return WhisperModel(WHISPER, device="cpu", compute_type="int8", cpu_threads=4, download_root=str(HOME / "whisper"),
                        local_files_only=local, revision=WHISPER_REV)


# ---------------------------------------------------------------- voice
def norm(w):
    return re.sub(r"[^\w]", "", w.lower())


def hear(model, a, sr):
    """words with times; raw samples in, so the audio library's file reader is never involved"""
    import numpy as np
    n = int(len(a) * 16000 / sr)
    a16 = np.interp(np.arange(n) * sr / 16000, np.arange(len(a)), a).astype("float32")
    segs, _ = model.transcribe(a16, word_timestamps=True)
    return [(w.word.strip(), float(w.start), float(w.end)) for s in segs for w in s.words]


def align(said, heard, length):
    """time for every word of the SCRIPT, also where the recogniser spelled it differently. Returns times, differences"""
    from difflib import SequenceMatcher
    t, diff = [0.0] * len(said), []
    for tag, i1, i2, j1, j2 in SequenceMatcher(None, [norm(w) for w in said], [norm(h[0]) for h in heard], False).get_opcodes():
        if tag == "equal":
            for k in range(i2 - i1):
                t[i1 + k] = heard[j1 + k][1]
            continue
        a = heard[j1][1] if j1 < len(heard) else length
        b = heard[j2 - 1][2] if j2 > j1 else a
        for k in range(i1, i2):
            t[k] = a + (b - a) * (k - i1) / max(1, i2 - i1)
        diff.append(f'script "{" ".join(said[i1:i2])}" / heard "{" ".join(h[0] for h in heard[j1:j2])}"')
    i = 0
    while i < len(t):                              # the recogniser can give neighbours one time; spread them, so beats do not coincide
        j = i + 1
        while j < len(t) and t[j] <= t[i] + .02:
            j += 1
        nxt = t[j] if j < len(t) else max(length, t[i] + .1)
        for k in range(i + 1, j):
            t[k] = t[i] + (nxt - t[i]) * (k - i) / (j - i)
        i = j
    return t, diff


def load(d):
    p = d / "script.json"
    p.exists() or die(f"no script.json in {d}")
    s = json.loads(p.read_text(encoding="utf-8"))
    for k in ("title", "out", "lines"):
        k in s or die(f'script.json needs "{k}"')
    s["lines"] = [{"say": x, "show": x} if isinstance(x, str) else {"say": x["say"], "show": x.get("show", x["say"])} for x in s["lines"]]
    return s


# ---------------------------------------------------------------- nothing private in a public video
MINE, REPOS = HOME / "private-terms.txt", HOME / "private-repos.txt"      # on this computer only, never in a repository
GENERIC = set("admin api app backend blog client config demo docs example frontend home notes plugin private root sandbox scripts server shop site test tests theme tools user web website".split())
KNOWN = set("wordpress woocommerce javascript typescript github youtube css/js js/css html/css".split())
NEVER = {                                     # no entry in "public" clears these
    "an e-mail address": r"[\w.+-]+@(?!example\.)[\w-]+\.\w+",
    "a key or token": r"\b(?:sk|pk|rk|ghp|gho|ghs|ghu|xox[a-z]|AKIA|AIza|eyJ)[-_]?[\w-]{10,}|\bgithub_pat_\w+|\b[A-Za-z]{2,8}_(?=\w*\d)[A-Za-z0-9]{12,}|\b[0-9a-fA-F]{20,}\b|\b(?=\w*\d)(?=\w*[a-z])(?=\w*[A-Z])\w{24,}\b|-----BEGIN",
    "a password or key in an address": r"://[^/\s]+:[^/\s]+@|[?&](?:key|token|sig|signature|secret|pass|password|auth|nonce)=",
    "a path on this computer": r"\b[A-Za-z]:[\\/]|(?<!\w)~[\\/]|(?<![\w.])/(?:home|Users|root|etc|var|srv|opt|mnt)/|\\\\\w",
    "an internal address": r"\blocalhost\b|\b[\w-]+\.(?:local|internal|lan|intranet|corp)\b|\b(?!192\.0\.2\.|198\.51\.100\.|203\.0\.113\.)(?:\d{1,3}\.){3}\d{1,3}\b",
}


def private_terms():
    """private repositories, this computer, its user, and the user's own list; {name: where it comes from}"""
    import getpass, platform
    got = None
    if shutil.which("gh"):
        try:
            r = subprocess.run(["gh", "api", "--paginate", "user/repos?visibility=private&per_page=100", "--jq", ".[].name"], capture_output=True, text=True, encoding="utf-8", timeout=40)
            got = r.stdout.split("\n") if r.returncode == 0 else None
        except subprocess.TimeoutExpired:
            pass
    if got is not None:
        REPOS.write_text("\n".join(got), encoding="utf-8")
    elif REPOS.exists():
        got = REPOS.read_text(encoding="utf-8").split("\n")
        print("GitHub did not answer; private repositories are from the list saved", time.strftime("%Y-%m-%d", time.localtime(REPOS.stat().st_mtime)))
    elif MINE.exists():
        got = []
        print(f"private repositories unknown (gh is not logged in); only {MINE} is used")
    else:
        die(f"cannot tell which names are private. Run `gh auth login`, or ask the user for the names and write them to {MINE}, one per line")
    who = run(["git", "config", "--global", "--default", "", "user.name"]).stdout if shutil.which("git") else ""
    own = [x.strip() for x in MINE.read_text(encoding="utf-8").splitlines()] if MINE.exists() else []
    terms = {n.strip(): "a private repository" for n in got}
    terms |= {getpass.getuser(): "this computer's user", platform.node(): "this computer's name", who.strip(): "the user's own name"}
    terms = {n: w for n, w in terms.items() if len(n) > 2 and n.lower() not in GENERIC}
    terms |= {n: "on the user's private list" for n in own if n and n[0] not in "#!"}
    allowed = {n[1:].strip().lower() for n in own if n.startswith("!")}
    return {n: w for n, w in terms.items() if n.lower() not in allowed}


def codelike(text):
    """words that look like a name from code or a host: a.b, a-b, a_b, a/b, camelCase, $x, ?x"""
    for w in text.split():
        w = re.sub(r"['’]s$", "", w.strip("\"'“”‘’()[]{}<>,;:!…·•→←=+*|").rstrip(".?"))
        if not re.search(r"[^\W\d_]", w) or w.lower() in KNOWN or re.fullmatch(r"(https?://)?([\w-]+\.)*example\.(com|org|net)(/[\w/.-]*)?", w):
            continue
        if re.search(r"\w[-_./\\:@#$&?=]+\w|^[/.~@#$?_-]+\w|\w_$|[a-z][A-Z]", w):
            yield w


def shown_on(name, url):
    """None if that public page, read without a login, contains the name; else the reason"""
    import html, urllib.parse
    u = urllib.parse.urlsplit(url)
    if u.scheme != "https" or name.lower() in urllib.parse.unquote_plus(u.query).lower():
        return "needs the https address of a page that shows the name, not a search for it"
    try:
        with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"}), timeout=20) as r:
            page = html.unescape(r.read(4_000_000).decode("utf-8", "replace"))
    except Exception as e:
        return f"{url} cannot be read without a login ({e})"
    return None if name.lower() in page.lower() else f"{url} does not contain it"


def leaks(s, drawn=None):
    """(what blocks a render, the names that were cleared). Everything a viewer can read or hear is checked; drawn = result of K._.texts()"""
    from concurrent.futures import ThreadPoolExecutor
    texts = [s["title"], *(l[k] for l in s["lines"] for k in ("say", "show"))]
    drawn = drawn or {"texts": [], "frames": [], "pictures": 0}
    whole = drawn["texts"]                                                 # typed-out text: only the finished word counts
    whole = [x for x in whole if not any(y != x and y.startswith(x) and len(x) > 1 for y in whole)]
    everything = dict.fromkeys(texts + [pathlib.Path(s["out"]).stem] + drawn["texts"] + drawn["frames"])
    bad, cleared = {}, []
    for what, rx in NEVER.items():
        for x in everything:
            for m in re.finditer(rx, x):
                bad[f'"{m.group(0)}" is {what}'] = 1
    for n, where in private_terms().items():                               # any case, any separator, also spelled out for the voice
        rx = r"(?<![^\W_])" + r"[\W_]*".join(map(re.escape, re.sub(r"[\W_]", "", n))) + r"(?![^\W_])"
        if any(re.search(rx, x, re.I) for x in everything):
            bad[f'"{n}" is {where}'] = 1
    if drawn["pictures"]:
        bad["the scene draws a picture (drawImage); text inside it cannot be checked, so draw it with the kit"] = 1
    told = " ".join(bad).lower()
    public, seen = {k.lower(): (k, v) for k, v in s.get("public", {}).items()}, {}
    for x in texts + whole:
        for w in codelike(x):
            if w.lower() not in told:
                seen.setdefault(w.lower(), w)
    pages = []
    for low, w in seen.items():
        v = public.get(low, (w, ""))[1]
        if v == "example" or v == "word" and re.fullmatch(r"[^\W\d_]+([-/][^\W\d_]+)+", w):
            cleared.append(f"{w}: {v}")
        elif v.startswith("http"):
            pages.append((w, v))
        else:
            bad[f'"{w}" looks like a name from code or a host and has no entry in "public"'] = 1
    with ThreadPoolExecutor(8) as ex:
        for (w, v), why in zip(pages, ex.map(lambda p: shown_on(*p), pages)):
            if why:
                bad[f'"{w}": {why}'] = 1
            else:
                cleared.append(f"{w}: public on {v}")
    return list(bad), cleared, [x for x in whole if re.search(r"[^\W\d_]", x)]


def ask(d, what, limit=30):
    return worker(["_ask", d, what], limit)


def voice(d):
    import numpy as np, soundfile as sf
    from kokoro_onnx import Kokoro
    s, work = load(d), d / "work"
    never = [x for x in leaks(s)[0] if '"public"' not in x]
    never and die("private, not for a public video:\n  " + "\n  ".join(never))
    work.mkdir(exist_ok=True)
    k, model = Kokoro(str(HOME / "kokoro.onnx"), str(HOME / "voices.bin")), whisper()
    parts, t, lines, diffs, words = [], LEAD, [], [], 0
    for i, l in enumerate(s["lines"], 1):
        a, sr = k.create(l["say"], voice=VOICE, speed=SPEED, lang=LANG)
        a = np.asarray(a, dtype="float32")
        on = np.where(np.abs(a) > .008)[0]
        a = a[max(0, on[0] - int(.02 * sr)): on[-1] + int(.06 * sr)]
        said = l["say"].split()
        at, df = align(said, hear(model, a, sr), len(a) / sr)
        diffs += [f"line {i}: {x}" for x in df]
        words += len(said)
        lines.append({"start": round(t, 3), "end": round(t + len(a) / sr, 3), "show": l["show"], "words": [{"w": w, "t": round(t + x, 2)} for w, x in zip(said, at)]})
        parts += [a, np.zeros(int(sr * GAP), "float32")]
        t += len(a) / sr + GAP
    dur = round((lines[-1]["end"] + HOLD) * FPS) / FPS
    sf.write(work / "raw.wav", np.concatenate(parts), sr)
    chain = f"adelay={int(LEAD * 1000)}:all=1,highpass=f=70,loudnorm=I={LUFS}:TP={PEAK}:LRA=7"
    m = run(["ffmpeg", "-hide_banner", "-i", work / "raw.wav", "-af", chain + ":print_format=json", "-f", "null", "-"]).stderr
    j = json.loads(m[m.rindex("{"): m.rindex("}") + 1])
    chain += "".join(f":measured_{a}={j[b]}" for a, b in (("I", "input_i"), ("TP", "input_tp"), ("LRA", "input_lra"), ("thresh", "input_thresh"))) + f":offset={j['target_offset']}:linear=true"
    run(["ffmpeg", "-y", "-v", "error", "-i", work / "raw.wav", "-af", f"{chain},apad,atrim=0:{dur},aresample=48000", "-ac", "2", work / "voice.wav"])
    (work / "cues.js").write_text("window.CUES = " + json.dumps({"duration": dur, "lines": lines}, ensure_ascii=False) + ";\n", encoding="utf-8")
    ts = lambda x: "%02d:%02d:%02d,%03d" % (x // 3600, x // 60 % 60, x % 60, round(x % 1 * 1000) % 1000)
    ends = [min(l["end"] + .1, lines[i + 1]["start"] if i + 1 < len(lines) else dur) for i, l in enumerate(lines)]
    (work / "subs.srt").write_text("\n".join(f"{i}\n{ts(l['start'])} --> {ts(e)}\n{l['show']}\n" for i, (l, e) in enumerate(zip(lines, ends), 1)), encoding="utf-8")
    for i, l in enumerate(lines, 1):
        print(f"line {i}  {l['start']:5.2f}-{l['end']:5.2f}  " + " ".join(f"{w['w']}@{w['t']:.2f}" for w in l["words"]))
    print(f"video length {dur:.2f} s, {words} words")
    print("heard differently (a same-sounding spelling is fine, anything else needs a respelled \"say\"):" if diffs else "every word was recognised", *diffs, sep="\n  " if diffs else "")
    rate, goal = words / (dur - LEAD - HOLD), s.get("target")
    low, high = (.9 * goal, 1.2 * goal) if goal else (SHORTEST, LONGEST)
    if dur > high:
        die(f"too long: cut about {int((dur - high + .5) * rate) + 1} words, or use shorter ones. Do not raise the speed.")
    if dur < low:
        die(f"too short: there is room for about {int((low + 2 - dur) * rate)} more words")


# ---------------------------------------------------------------- picture
def player(d):
    said = d / "work" / "cues.js"
    said.exists() or die("run the voice step first")
    [(" ".join(w["w"] for w in l["words"]), l["show"]) for l in cues(d)["lines"]] == [(" ".join(l["say"].split()), l["show"]) for l in load(d)["lines"]] or die("the lines changed after the voice step; run voice again")
    (d / "scene.js").exists() or die(f"no scene.js in {d}")
    u = lambda p: pathlib.Path(p).resolve().as_uri()
    html = f"""<!doctype html><meta charset="utf-8"><style>
@font-face{{font-family:Inter;src:url({u(HOME / 'Inter.ttf')});font-weight:100 900}}
@font-face{{font-family:JBM;src:url({u(HOME / 'JetBrainsMono.ttf')});font-weight:100 800}}
body{{margin:0;background:#0b1a33}}canvas{{display:block}}</style><canvas id="c" width="{W}" height="{H}"></canvas>
<script src="{u(said)}"></script><script src="{u(HERE / 'kit.js')}"></script><script>(()=>{{</script>
"""
    # the scene runs inside a function, so none of its names can replace a browser global
    html = html.replace("<script>(()=>{</script>\n", "<script>(()=>{\n" + (d / "scene.js").read_text(encoding="utf-8").replace("</script", "<\\/script") + "\n})()</script>\n")
    p = d / "work" / "player.html"
    p.write_text(html, encoding="utf-8")
    return p


def grab(page_file, jobs, quality, lint=False):
    """jobs = [(time, file)]; returns kit warnings"""
    from playwright.sync_api import sync_playwright
    with sync_playwright() as p:
        b = p.chromium.launch(args=["--allow-file-access-from-files"])
        pg, errs = b.new_page(viewport={"width": W, "height": H}), []
        pg.on("pageerror", lambda e: errs.append(str(e)))
        pg.goto(page_file.as_uri())
        if errs:
            die("scene.js: " + "; ".join(errs))
        try:
            pg.evaluate("K._.ready()")
            for t, f in jobs:
                f.write_bytes(base64.b64decode(pg.evaluate("([t,q])=>K._.grab(t,q)", [t, quality])))
            warn = pg.evaluate("K._.lint()") if lint else []
            n = pg.evaluate("K._.shots()")
        except Exception as e:
            die("scene.js: " + str(e).split("\n")[0])
        b.close()
    if lint and n > 5:
        warn.append(f"{n} camera positions; the house style has at most 5, the last one showing the whole map")
    return warn


def worker(args, limit):
    """run one drawing step in its own process; a scene that loops forever is stopped with everything it started"""
    p = subprocess.Popen([str(PY), str(HERE / "intro.py"), *map(str, args)], stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, encoding="utf-8", errors="replace", start_new_session=os.name != "nt")
    p.limit = time.time() + limit
    return p


def finish(p):
    try:
        out, _ = p.communicate(timeout=max(1, p.limit - time.time()))
    except subprocess.TimeoutExpired:
        if os.name == "nt":
            subprocess.run(["taskkill", "/T", "/F", "/PID", str(p.pid)], capture_output=True)
        else:
            os.killpg(p.pid, 9)
        die("the scene never finished drawing: look for an endless loop or a function that calls itself in scene.js")
    if p.returncode:
        die(out.strip().removeprefix("STOP: ")[-900:])
    return out.strip()


def cues(d):
    t = (d / "work" / "cues.js").read_text(encoding="utf-8")
    return json.loads(t[t.index("{"): t.rindex("}") + 1])


def moments(c):
    """first frame, middle and end of every line, closing map"""
    m = [0.0] + [x for l in c["lines"] for x in ((l["start"] + l["end"]) / 2, l["end"] - .05)] + [c["duration"] - .1]
    return [round(x, 2) for x in m]


def sheet(files, out):
    n, cols = len(files), 3
    rows = -(-n // cols)
    args = [a for f in files for a in ("-i", f)]
    scale = "".join(f"[{i}]scale=640:-1[v{i}];" for i in range(n))
    lay = "|".join(f"{i % cols * 640}_{i // cols * 360}" for i in range(n))
    run(["ffmpeg", "-y", "-v", "error", *args, "-filter_complex", f"{scale}{''.join(f'[v{i}]' for i in range(n))}xstack=inputs={n}:layout={lay}:fill=black", "-frames:v", "1", "-q:v", "3", out])
    return rows


def stills(d, times):
    page, c = player(d), cues(d)
    if times:
        times = [float(t) for t in times]
    else:                                          # the key moments, plus the middle and end of every camera move
        want = moments(c) + [x for a, b in json.loads(finish(ask(d, "moves"))) for x in ((a + b) / 2, b)]
        times = []
        for x in sorted(want):
            if not times or x - times[-1] > .12:
                times.append(round(x, 2))
    out = d / "work" / "stills"
    shutil.rmtree(out, ignore_errors=True)
    out.mkdir()
    note, read = worker(["_stills", d, *times], 30), ask(d, "texts")
    note, read = finish(note), json.loads(finish(read))
    files = [out / f"{t:05.2f}.jpg" for t in times]
    if len(files) > 1:
        sheet(files, d / "work" / "sheet.jpg")
        print("look at:", d / "work" / "sheet.jpg", " times, left to right:", " ".join(f"{t:.2f}" for t in times))
    print("full-size frames:", out)
    print(note)
    bad, cleared, texts = leaks(load(d), read)
    print("on screen:", " | ".join(texts))
    print("cleared:", "; ".join(cleared) or "no names needed it")
    print("PRIVATE OR NOT CLEARED, render will refuse:\n  " + "\n  ".join(bad) if bad else "nothing private found by the tool; now read the list above yourself")


def render(d, replace):
    page, c, s, work = player(d), cues(d), load(d), d / "work"
    out = pathlib.Path(s["out"])
    out = out if out.is_absolute() else (d / out).resolve()
    if out.exists() and not replace:
        die(f"{out} exists; pass --replace to overwrite it")
    out.parent.is_dir() or die(f"output folder {out.parent} does not exist")
    bad, cleared, _ = leaks(s, json.loads(finish(ask(d, "texts"))))
    bad and die("not fit for a public video:\n  " + "\n  ".join(bad))
    frames, dur = work / "frames", c["duration"]
    shutil.rmtree(frames, ignore_errors=True)
    frames.mkdir()
    for p in [worker(["_frames", d, k], 100) for k in range(WORKERS)]:
        finish(p)
    total = round(dur * FPS)
    got = len(list(frames.glob("*.jpg")))
    got == total or die(f"{got} of {total} frames were drawn")
    run(["ffmpeg", "-y", "-v", "error", "-framerate", FPS, "-i", frames / "%05d.jpg", "-i", work / "voice.wav", "-i", work / "subs.srt", "-map", "0:v", "-map", "1:a", "-map", "2:s",
         "-vf", "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p", "-c:v", "libx264", "-preset", "medium", "-crf", "16", "-threads", "6", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-color_range", "tv",
         "-c:a", "aac", "-b:a", "192k", "-c:s", "mov_text", "-metadata:s:s:0", "language=eng", "-metadata:s:a:0", "language=eng", "-metadata", "title=" + s["title"], "-movflags", "+faststart", "-t", dur, out])
    check(d, out, c, s)
    print("names shown and why they may be:", "; ".join(cleared) or "none from code")
    shutil.rmtree(frames, ignore_errors=True)


def check(d, out, c, s):
    import soundfile as sf
    work, bad = d / "work", []
    info = json.loads(run(["ffprobe", "-v", "error", "-show_entries", "format=duration,size:stream=codec_type,width,height,r_frame_rate", "-of", "json", out]).stdout)
    v = next(x for x in info["streams"] if x["codec_type"] == "video")
    kinds, dur = sorted(x["codec_type"] for x in info["streams"]), float(info["format"]["duration"])
    if (v["width"], v["height"], v["r_frame_rate"], kinds) != (W, H, f"{FPS}/1", ["audio", "subtitle", "video"]) or abs(dur - c["duration"]) > .1:
        bad.append(f"unexpected format: {v} {kinds} {dur}")
    e = run(["ffmpeg", "-hide_banner", "-i", out, "-map", "0:a", "-af", "ebur128=peak=true", "-f", "null", "-"]).stderr
    loud, peak = float(re.findall(r"I:\s+(-?[\d.]+) LUFS", e)[-1]), float(re.findall(r"Peak:\s+(-?[\d.]+) dBFS", e)[-1])
    if abs(loud - LUFS) > 1 or peak > -1:
        bad.append("loudness outside the target")
    run(["ffmpeg", "-y", "-v", "error", "-i", out, "-map", "0:a", "-ac", "1", work / "final.wav"])
    a, sr = sf.read(work / "final.wav", dtype="float32")
    _, diff = align(" ".join(l["say"] for l in s["lines"]).split(), hear(whisper(), a, sr), dur)
    times, tmp = moments(c), work / "final"
    shutil.rmtree(tmp, ignore_errors=True)
    tmp.mkdir()
    for t in times:
        run(["ffmpeg", "-y", "-v", "error", "-ss", t, "-i", out, "-frames:v", "1", "-vf", "scale=in_color_matrix=bt709:in_range=tv:out_color_matrix=bt601:out_range=pc,format=yuvj420p", "-q:v", "2", tmp / f"{t:05.2f}.jpg"])
    sheet([tmp / f"{t:05.2f}.jpg" for t in times], work / "final-sheet.jpg")
    print(f"video: {out}\n{dur:.2f} s, {W}x{H}, {FPS} fps, {int(info['format']['size']) / 1e6:.1f} MB, {loud} LUFS, peak {peak} dBFS, subtitle track included")
    print("speech in the finished file:", "every word recognised" if not diff else "check these: " + "; ".join(diff))
    print("look at:", work / "final-sheet.jpg")
    if bad:
        die("; ".join(bad))


def main():
    for f in (sys.stdout, sys.stderr):
        f.reconfigure(encoding="utf-8", errors="replace")
    a = sys.argv[1:]
    if not a or a[0] in ("-h", "--help"):
        print(__doc__)
        return
    if a[0] == "setup":
        return setup()
    PY.exists() or die("run setup first")
    if pathlib.Path(sys.prefix).resolve() != VENV.resolve():        # everything else runs in the private environment
        sys.exit(subprocess.run([str(PY), __file__, *a]).returncode)
    if a[0] == "_whisper":
        whisper(local=False)
        return
    replace = "--replace" in a
    a = [x for x in a if x != "--replace"]
    len(a) > 1 or die("which folder? see --help")
    d = pathlib.Path(a[1]).resolve()
    if a[0] == "voice":
        voice(d)
    elif a[0] == "stills":
        stills(d, a[2:])
    elif a[0] == "render":
        render(d, replace)
    elif a[0] == "_stills":
        w = grab(d / "work" / "player.html", [(float(t), d / "work" / "stills" / f"{float(t):05.2f}.jpg") for t in a[2:]], .92, lint=True)
        print("(checked: text while the camera rests, and the ticket; shapes, and labels passed over during a move, need your eyes)")
        print("\n".join(["picture warnings:"] + ["  " + x for x in w]) if w else "no picture warnings")
    elif a[0] == "_ask":
        from playwright.sync_api import sync_playwright
        with sync_playwright() as p:
            b = p.chromium.launch(args=["--allow-file-access-from-files"])
            pg, errs = b.new_page(viewport={"width": W, "height": H}), []
            pg.on("pageerror", lambda e: errs.append(str(e)))
            pg.goto((d / "work" / "player.html").as_uri())
            errs and die("scene.js: " + "; ".join(errs))
            try:
                print(json.dumps(pg.evaluate({"moves": "K._.moves()", "texts": f"K._.texts({FPS})"}[a[2]])))
            except Exception as e:
                die("scene.js: " + str(e).split("\n")[0])
            b.close()
    elif a[0] == "_frames":
        total = round(cues(d)["duration"] * FPS)
        grab(d / "work" / "player.html", [(i / FPS, d / "work" / "frames" / f"{i:05d}.jpg") for i in range(total) if i * WORKERS // total == int(a[2])], .97)
    else:
        die(f"unknown command {a[0]}; see --help")


if __name__ == "__main__":
    main()
