#!/usr/bin/env python3
"""Dessert outside Plasma: the same Scene.qml, in one window per monitor. Started by the GNOME extension."""
import json, os, signal, sys

from PySide6.QtCore import ClassInfo, Property, QObject, QTimer, QUrl, Qt, Signal, Slot
from PySide6.QtDBus import QDBusConnection, QDBusInterface
from PySide6.QtGui import QGuiApplication
from PySide6.QtQml import QQmlComponent, QQmlEngine, QQmlPropertyMap

ID = "io.github.carloalbertogiordano.dessert"
HERE = os.path.dirname(os.path.abspath(__file__))
CONFIG = os.path.join(os.environ.get("XDG_CONFIG_HOME") or os.path.expanduser("~/.config"), "dessert")
CACHE = os.environ.get("XDG_CACHE_HOME") or os.path.expanduser("~/.cache")
STATE = os.path.join(CONFIG, "state.json")
DEFAULTS = {"Latitude": 41.9, "Longitude": 12.5, "SimulatedHour": -1.0, "SandMoved": 0.0, "SandAge": 0.0, "SandTime": 0.0,      # as in config/main.xml
            "OasisStart": 0.0, "Seen": "", "Relic": "", "Update": "", "ShowEvent": "", "WeatherOverride": ""}


def read(path):
    try:
        with open(path) as f:
            return f.read()
    except OSError:
        return ""


def write(path, text):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path + ".new", "w") as f:
        f.write(text)
    os.replace(path + ".new", path)


@ClassInfo({"D-Bus Interface": ID})
class Host(QObject):
    changed = Signal()

    def __init__(self):
        super().__init__()
        self._covered, self._animations, self._unplugged, self._desktop, self._count, self.maps, self.windows = [], True, False, 0, 1, {}, {}
        try:
            self.state = json.loads(read(STATE) or "{}")
        except ValueError:
            self.state = {}
        self.saving = QTimer(self, singleShot=True, interval=1000)
        self.saving.timeout.connect(self.save)
        self.power = QDBusInterface("org.freedesktop.UPower", "/org/freedesktop/UPower", "org.freedesktop.UPower", QDBusConnection.systemBus())
        self.look = QTimer(self, interval=15000)
        self.look.timeout.connect(self.plug)
        self.look.start()
        self.plug()

    covered = Property("QStringList", lambda self: self._covered, notify=changed)
    animations = Property(bool, lambda self: self._animations, notify=changed)
    unplugged = Property(bool, lambda self: self._unplugged, notify=changed)
    desktop = Property(int, lambda self: self._desktop, notify=changed)
    count = Property(int, lambda self: self._count, notify=changed)

    def plug(self):
        now = bool(self.power.property("OnBattery"))
        if now != self._unplugged:
            self._unplugged = now
            self.changed.emit()

    @Slot(str, bool, int, int)
    def Desk(self, covered, animations, desktop, count):
        self._covered, self._animations, self._desktop = covered.split(), animations, desktop
        self._count = max(self._count, count)      # GNOME adds and removes workspaces all the time: the landscapes once made are kept
        self.changed.emit()

    @Slot(str)
    def Show(self, event):
        for m in self.maps.values():
            m.insert("ShowEvent", event)

    @Slot(result="QStringList")
    def texts(self):
        return [read(os.path.join(CONFIG, "config.yaml")), read(os.path.join(CACHE, "dessert-location")), read(os.path.join(CACHE, "dessert-sky"))]

    @Slot(str)
    def saveSky(self, numbers):
        write(os.path.join(CACHE, "dessert-sky"), numbers + "\n")

    def save(self):
        write(STATE, json.dumps(self.state, indent=1))

    def settings(self, screen):
        if screen not in self.maps:
            m, kept = QQmlPropertyMap(self), self.state.setdefault(screen, {})
            for key, value in DEFAULTS.items():
                m.insert(key, kept.get(key, value))

            def keep(key, value):
                kept[key] = value
                self.saving.start()
            m.valueChanged.connect(keep)
            self.maps[screen] = m
        return self.maps[screen]


def main():
    signal.signal(signal.SIGINT, signal.SIG_DFL)
    signal.signal(signal.SIGTERM, signal.SIG_DFL)
    app = QGuiApplication(sys.argv)
    app.setApplicationName("dessert")
    app.setDesktopFileName(ID)
    app.setQuitOnLastWindowClosed(False)      # a monitor may go and come back
    host, engine = Host(), QQmlEngine()
    engine.exit.connect(lambda code: QTimer.singleShot(0, lambda: app.exit(code)))      # the scene does not load
    engine.addImportPath(os.path.join(HERE, "qml"))
    engine.rootContext().setContextProperty("host", host)
    page = QQmlComponent(engine, QUrl.fromLocalFile(os.path.join(HERE, "Desk.qml")))

    def add(screen):
        w = page.createWithInitialProperties({"settings": host.settings(screen.name())})
        if not w:
            sys.exit(page.errorString())
        w.setScreen(screen)
        host.windows[screen] = w

        def fit():
            g = screen.geometry()
            w.setTitle(f"dessert {g.x()},{g.y()}")
            w.setProperty("spot", f"{g.x()},{g.y()}")
            w.setGeometry(g)
        fit()
        screen.geometryChanged.connect(fit)
        w.show()

    def drop(screen):
        if w := host.windows.pop(screen, None):
            w.close()
            w.deleteLater()

    bus = QDBusConnection.sessionBus()
    bus.registerObject("/", host, QDBusConnection.RegisterOption.ExportAllSlots)
    if not bus.registerService(ID):
        sys.exit("dessert: already running")
    app.screenAdded.connect(add)
    app.screenRemoved.connect(drop)
    for screen in app.screens():
        add(screen)
    sys.exit(app.exec())


if __name__ == "__main__":
    main()
