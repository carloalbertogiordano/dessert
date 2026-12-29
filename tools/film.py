#!/usr/bin/env python3
"""Films the caravans and scenes of docs/gallery: the real wallpaper off screen, one beat at a time, so every film runs smoothly on any computer.

    python3 tools/film.py [name...]            writes docs/gallery/NAME.webp (all of them without a name); needs PySide6, Pillow and the Plasma 6 QML modules
    python3 tools/film.py --sheet [name...]    a sheet of stills from the start to the end of a scene, to choose the moment: NAME.png in the current folder
"""
import json, os, pathlib, subprocess, sys, tempfile
HERE = pathlib.Path(__file__).resolve().parent
UI, OUT = (HERE.parent / "package/contents/ui").as_uri(), HERE.parent / "docs/gallery"
FPS, W, H = 12, 640, 270
FILMS = json.loads((HERE / "films.json").read_text())

QML = """
import QtQuick
import QtQuick.Window
import "%(ui)s/lib/caravans.js" as T
Window { id: w; width: 2560; height: 1440; visible: true
    QtObject { id: wall; property color accentColor; property var configuration: (%(conf)s) }
    Loader { id: l; anchors.fill: parent; Component.onCompleted: setSource("%(ui)s/Scene.qml", { wall: wall }) }
    function each(i, f) { f(i); for (const c of i.children) each(c, f) }
    readonly property var f: (%(film)s)
    property var show; property var car; property var part: ({}); property real cx; property real cy; property real wide
    function beat(dt) { const r = l.item; if (f.hours) r.now = new Date(r.now.getTime() + dt * f.hours * 3600000 / f.secs); r.clock += dt; r.beat(dt); if (f.follow) frame()
        if (f.flashes) { run += dt; let p = 0; for (const t of f.flashes) { const s = run - t; if (s >= 0 && s < dt * 1.01) { part.lightning.strike(); part.lightning.px = w.width * (0.3 + 0.4 * Math.random()) } if (s >= 0 && s < 1.3) p = Math.max(p, s < 0.1 ? s * 10 : s < 0.27 ? 1 - 3.8 * (s - 0.1) : s < 0.39 ? 0.35 + 3.75 * (s - 0.27) : 0.8 * Math.pow(1 - (s - 0.39) / 0.91, 2)) } part.lightning.power = p } }
    property real run: 0      // a flash is an animation with a time of its own: here it is played by hand
    function start() {
        const r = l.item; r.frozen = true; r.now = new Date(f.date ?? "2026-09-24T12:00Z")
        each(r, x => { if (x.acts !== undefined && x.ask !== undefined) show = x; if (x.toEvent !== undefined) car = x; const n = String(x).split("_")[0].toLowerCase(); if (!part[n]) part[n] = x })
        for (const n in f.root ?? {}) r[n] = f.root[n]      // what is there already
        car.walked = 1e7; car.wait = 1e7; car.trod = false
    }
    function walk(g, at, p, k, secs) { car.plane = p; car.trod = true; car.size = 1; car.who = f.night ? T.lamps(g) : g; car.walked = car.paces = at + (T.caravanUnits(car.who) - 60) * k / 2 - car.speed * secs }      // in the middle there after so many seconds
    function play() {
        const r = l.item, p = f.plane ?? 1, k = r.lifeK * r.sizeOn(p); wide = f.wide ?? 1000; if (f.oasis) { r.oasisTry = f.oasis; r.oasisPlane = p }
        if (f.scene) { const g = T.called(f.scene); if (!show.play(g ? g.scene(g) : f.scene, p)) return false; const n = Math.round(((f.from ?? 0) - show.t) / 0.05 / show.tempo); for (let i = 0; i < n; i++) beat(0.05) }
        else if (f.caravan) {
            const g = T.feast(f.caravan) ?? T.called(f.caravan), mid = w.width * (f.at ?? 0.5); walk(g, mid, p, k, f.secs / 2)
            const v = car.speed; if (!f.wide) wide = Math.min(2300, Math.max(640, ((T.caravanUnits(car.who) + 60) * k + v * f.secs) * 1.15)); cx = mid; cy = r.skyline(mid, p); for (let i = 0; i < 4; i++) beat(0.02)
        } else { const c = f.call; if (f.passer) walk(T.called(f.passer), w.width * (f.at ?? f.x ?? 0.5), p, k, (f.from ?? 0) + f.secs / 2); if (c) { if (c[0] === "magi") { r.magiTry = c[1]; if (c[1] < 13) part.magi.at = part.magi.goal - 190 } else if (c[0] === "comet") part.comet.asked = true; else part[c[0]].start(c[1]) } for (let i = 0; i < (f.from ?? 0) * 20; i++) beat(0.05) }
        frame(); if (f.near) { const [n, x, y] = f.near, o = part[n]; cx = o[x] + (o.dir ?? 0) * (f.lead ?? 0); cy = y ? o[y] : r.skyline(Math.max(0, Math.min(w.width, cx)), p) } return true
    }
    // x: scene units for a scene, a share of the screen for the rest
    function frame() {
        const r = l.item, p = f.scene ? show.plane : f.plane ?? 1
        if (f.follow) { cx = part[f.follow].x + part[f.follow].width / 2; cy = part[f.follow].y + part[f.follow].height / 2; return }
        if (f.scene) { cx = show.at + (f.x ?? 800) * show.k; cy = f.y ? w.height * f.y : r.skyline(Math.max(0, Math.min(w.width, cx)), p) } else if (!f.caravan) { cx = w.width * (f.x ?? 0.5); cy = f.y ? w.height * f.y : r.skyline(cx, p) } else if (f.y) cy = w.height * f.y
    }
}
"""


def shoot(name, sheet):
    from PySide6.QtCore import QMetaObject, QTimer, Qt, qInstallMessageHandler, Q_ARG
    from PySide6.QtGui import QGuiApplication, QImage, QPainter
    from PySide6.QtQml import QQmlApplicationEngine
    from PIL import Image
    from PySide6.QtQuick import QQuickWindow  # noqa: F401  the window is one of these only if it is known
    film = {"secs": 6, **FILMS[name]}; tmp = pathlib.Path(os.environ["XDG_CONFIG_HOME"])
    qInstallMessageHandler(lambda kind, where, text: None if any(s in text for s in ("before its declaration", "platform plugin", "dessert: ")) else print(name, text, flush=True))
    conf = {"Latitude": film.get("place", [41.9, 12.5])[0], "Longitude": film.get("place", [41.9, 12.5])[1], "SimulatedHour": -1 if film.get("hours") else film.get("hour", 23 if film.get("night") else 16.3), "WeatherOverride": film.get("weather", "10,9,270,0"), "SandMoved": 0, "SandAge": 0}
    (tmp / "film.qml").write_text(QML % {"ui": UI, "conf": json.dumps(conf), "film": json.dumps(film)})
    app, engine = QGuiApplication([]), QQmlApplicationEngine()
    for path in ("/usr/lib64/qt6/qml", "/usr/lib/qt6/qml", "/usr/lib/x86_64-linux-gnu/qt6/qml"): engine.addImportPath(path)
    engine.load(str(tmp / "film.qml")); w = engine.rootObjects()[0]
    call = lambda f, *a: QMetaObject.invokeMethod(w, f, Qt.DirectConnection, *[Q_ARG("QVariant", x) for x in a])

    def rest(ms):
        from PySide6.QtCore import QEventLoop
        loop = QEventLoop(); QTimer.singleShot(ms, loop.quit); loop.exec()

    def still():
        wide = w.property("wide"); tall = wide * H / W; x = min(max(0, w.property("cx") - wide / 2), 2560 - wide); y = min(max(0, w.property("cy") - tall * film.get("low", 0.72)), 1440 - tall)
        return w.grabWindow().copy(round(x), round(y), round(wide), round(tall)).scaled(W, H, Qt.IgnoreAspectRatio, Qt.SmoothTransformation).convertToFormat(QImage.Format_RGB888)

    rest(1500); call("start"); rest(1500); call("play"); rest(900 + 1000 * film.get("wait", 0))
    if sheet:
        every = film.get("every", 6); page = QImage(W * 4, (H + 4) * 6, QImage.Format_RGB888); page.fill(Qt.white); p = QPainter(page); show = w.property("show")
        for i in range(24):
            q = still(); p.drawImage(i % 4 * W, i // 4 * (H + 4), q); p.setPen(Qt.white if film.get("night") else Qt.black); f = p.font(); f.setPixelSize(30); p.setFont(f); p.drawText(i % 4 * W + 10, i // 4 * (H + 4) + 34, f"{show.property('t'):.0f}" if film.get("scene") else str(i * every))
            for _ in range(every * 10): call("beat", 0.1)
            rest(120)
        p.end(); page.save(f"{name}.png")
    else:
        out = OUT / f"{name}.webp"; speed = film.get("speed", 1); n = round(film["secs"] / speed * FPS)
        still(); shots = []
        for _ in range(n):
            for _ in range(2): call("beat", speed / FPS / 2)
            app.processEvents(); q = still(); shots.append(Image.frombuffer("RGB", (W, H), bytes(q.constBits()), "raw", "RGB", q.bytesPerLine(), 1))
        if os.environ.get("FRAMES"): [x.save(f"{os.environ['FRAMES']}/{name}_{i:03}.png") for i, x in enumerate(shots)]
        shots[0].save(out, save_all=True, append_images=shots[1:], duration=round(1000 / FPS), loop=0, quality=film.get("quality", 60), method=4, **(dict(kmin=0, kmax=1) if film.get("night") or film.get("hours") or film.get("whole") else dict(kmin=11, kmax=24)))      # whole pictures, or now and then: without them what moves leaves a trail, lamps above all
        print(f"{name}: {out.stat().st_size // 1024} KB", flush=True)
    sys.stdout.flush(); os._exit(0)


def main():
    args = sys.argv[1:]; sheet = "--sheet" in args; names = [a for a in args if a != "--sheet"] or list(FILMS); bad = 0
    for name in names:       # each in a scene of its own
        with tempfile.TemporaryDirectory() as tmp:
            conf = pathlib.Path(tmp, "dessert/config.yaml"); conf.parent.mkdir(); conf.write_text(f'place: "{", ".join(map(str, FILMS[name].get("place", [41.9, 12.5])))}"\ncheck_updates: false\ncaravans_at_night: true\n' + FILMS[name].get("settings", ""))
            env = {**os.environ, "QT_QPA_PLATFORM": "offscreen", "QT_QUICK_BACKEND": "rhi", "QSG_RHI_BACKEND": "opengl", "QSG_RENDER_LOOP": "basic", "XDG_CONFIG_HOME": tmp, "XDG_CACHE_HOME": tmp}
            bad |= subprocess.run([sys.executable, __file__, "--one", name, *(["--sheet"] if sheet else [])], env=env, timeout=300).returncode
    sys.exit(bad)


if __name__ == "__main__":
    if sys.argv[1:2] == ["--one"]: shoot(sys.argv[2], "--sheet" in sys.argv)
    else: main()
