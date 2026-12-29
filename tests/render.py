#!/usr/bin/env python3
"""Plays every caravan and every scene to the end, off screen, and fails at the first QML warning.

    python3 tests/render.py        needs PySide6 and the Plasma 6 QML modules; about two minutes, opens no window
"""
import os, pathlib, subprocess, sys, tempfile

UI = (pathlib.Path(__file__).resolve().parent.parent / "package/contents/ui").as_uri()
QML = """
import QtQuick
import QtQuick.Window
import "%(ui)s/lib/caravans.js" as T
import "%(ui)s/lib/doings.js" as D
Window { id: w; width: %(w)d; height: %(h)d; visible: true
    QtObject { id: wall; property color accentColor; property var configuration: ({ Latitude: 41.9, Longitude: 12.5, SimulatedHour: %(hour)s, WeatherOverride: "%(weather)s", SandMoved: 0, SandAge: 0 }) }
    Loader { id: l; anchors.fill: parent; Component.onCompleted: setSource("%(ui)s/Scene.qml", { wall: wall }) }
    function each(i, f) { f(i); for (const c of i.children) each(c, f) }
    property var show; property var caravan; property var doings; property int d: 0; property bool asked: false; property int wait: 0; property int i: 0; property int g: 0; property int p: %(plane)d      // how far away: scenes 0-2, caravans 0-3
    readonly property var groups: T.groups().concat(T.feast("birthday"), T.feast("halloween"))
    Timer { interval: 1500; running: true; onTriggered: { if (!l.item) { console.error("the scene does not load"); Qt.quit(); return } each(l.item, x => { if (x.acts !== undefined && x.ask !== undefined) w.show = x; if (x.toEvent !== undefined) w.caravan = x; if (x.hush !== undefined && x.what !== undefined) w.doings = x }); go.start() } }
    Timer { id: go; interval: 40; repeat: true; onTriggered: {
        if (show.on) { for (let n = 0; n < 160; n++) if (!show.advance(0.08)) return; return }
        const S = T.scenes(); if (i < S.length) { if (!show.play(S[i].id, p)) console.error("does not start:", S[i].id); i++; return }
        if (g < groups.length) { interval = 250; caravan.depart(groups[g], (g++ + p) %% 4); caravan.walked = w.width * 0.6; return }
        if (d < D.all().length) {      // what happens in each landscape: it is asked for, its landscape comes, it runs to its end
            l.item.frozen = true
            if (doings.on) { for (let n = 0; n < 12 && doings.on; n++) l.item.beat(1.5); wait = -1 }
            else if (wait < 0) { d++; asked = false; wait = 0 }      // it has been, and it is over
            else if (!asked) { interval = 250; asked = true; doings.start(D.all()[d].id) }
            else if (++wait > 40) { console.error("does not happen:", D.all()[d].id); d++; asked = false; wait = 0 }
            return }
        console.info("PLAYED", i, "scenes", g, "caravans", d, "doings"); Qt.quit() } }
}
"""


def play(file):
    from PySide6.QtCore import QTimer, qInstallMessageHandler
    from PySide6.QtGui import QGuiApplication
    from PySide6.QtQml import QQmlApplicationEngine
    qInstallMessageHandler(lambda kind, where, text: print(text, flush=True))
    app, engine = QGuiApplication([]), QQmlApplicationEngine()
    for path in ("/usr/lib64/qt6/qml", "/usr/lib/qt6/qml", "/usr/lib/x86_64-linux-gnu/qt6/qml"):
        engine.addImportPath(path)
    engine.load(file)
    QTimer.singleShot(180000, app.quit)       # never hang
    sys.exit(app.exec() if engine.rootObjects() else 1)


def main():
    tmp = tempfile.TemporaryDirectory()
    env = {**os.environ, "QT_QPA_PLATFORM": "offscreen", "QT_QUICK_BACKEND": "rhi", "QSG_RHI_BACKEND": "opengl", "XDG_CONFIG_HOME": tmp.name, "XDG_CACHE_HOME": tmp.name}      # default settings; the audio library hangs if it cannot write there
    runs = [dict(ui=UI, w=1920, h=1080, hour=12.3, plane=1, weather="20,8,270,0", settings="scenery: star_gate\n"), dict(ui=UI, w=2560, h=1440, hour=21, plane=0, weather="60,30,90,2", settings="scenery: west_bank\n"), dict(ui=UI, w=1920, h=1080, hour=16.5, plane=2, weather="20,8,270,0", settings="scenery: two_suns\n"),
            dict(ui=UI, w=1920, h=1080, hour=23.5, plane=1, weather="20,8,270,0", settings="caravans_at_night: true\n")]
    bad = False
    only = [int(x) for x in os.environ.get("RUNS", "").split()]      # RUNS="0 2": only these
    for i, run in enumerate(runs):       # one at a time: together they can hang the graphics chip of a laptop
        if only and i not in only: continue
        file = pathlib.Path(tmp.name, f"{i}.qml"); file.write_text(QML % run)
        conf = pathlib.Path(tmp.name, "dessert/config.yaml"); conf.parent.mkdir(exist_ok=True); conf.write_text(run.get("settings", ""))
        job = subprocess.Popen([sys.executable, __file__, str(file)], stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, env=env)
        lines = job.stdout.read().splitlines(); job.wait(timeout=10)
        known = ("used before its declaration", "platform plugin", "dessert: ")       # the first is noise: the constants are read only when painting
        odd = [x for x in lines if "PLAYED" not in x and not any(k in x for k in known)]
        print(f"{run['w']}x{run['h']} at {run['hour']}:", next((x for x in lines if "PLAYED" in x), "did not finish"), *odd[:10], sep="\n  ")
        bad |= bool(odd) or not any("PLAYED" in x for x in lines)
    sys.exit(bad)


play(sys.argv[1]) if sys.argv[1:] else main()
