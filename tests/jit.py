#!/usr/bin/env python3
"""Looks for a line that can bring down plasmashell. Qt's compiler for JavaScript (seen in 6.11.2) forgets a raw value in its accumulator after an assignment to a property;
if the very next thing is a block with a variable that a closure captures, as in

    ctx.lineWidth = 2; for (const f of list) points.forEach(p => use(p, f))

that value is taken for an object, and a garbage collection at that moment ends in a crash. Any statement with a value in between is enough. Found in the bytecode, for every function of the wallpaper."""
import os, re, subprocess, sys, tempfile
UI = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "package", "contents", "ui")
LOAD = '''
import glob, os, sys
from PySide6.QtCore import QUrl
from PySide6.QtGui import QGuiApplication
from PySide6.QtQml import QQmlComponent, QQmlEngine
a = QGuiApplication([]); e = QQmlEngine(); e.addImportPath("/usr/lib64/qt6/qml"); e.addImportPath("/usr/lib/qt6/qml"); keep = []
for f in glob.glob(sys.argv[1] + "/**/*.qml", recursive=True): keep.append(QQmlComponent(e, QUrl.fromLocalFile(f)))
sys.stdout.flush(); os._exit(0)
'''
RAW = {"SetLookup", "StoreElement", "StoreProperty", "StoreNameSloppy", "StoreNameStrict", "StoreSuperProperty"}
VICTIMS = {"PushBlockContext", "CloneBlockContext", "PushScriptContext", "PushCatchContext"}
KEEPS = re.compile(r"Store(Reg|Local|ScopedLocal)|Move|SetUnwindHandler|UnwindDispatch|PopContext|Jump|.*DeadTemporalZone|CheckException|Debug|Nop")      # what leaves the accumulator alone


def functions(ui):
    with tempfile.TemporaryDirectory() as tmp:
        env = dict(os.environ, QML_DISABLE_DISK_CACHE="1", QV4_SHOW_BYTECODE="1", QT_QPA_PLATFORM="offscreen", QT_FORCE_STDERR_LOGGING="1", QT_LOGGING_RULES="*=true", XDG_CONFIG_HOME=tmp, XDG_CACHE_HOME=tmp)
        text = subprocess.run([sys.executable, "-c", LOAD, ui], env=env, capture_output=True, text=True, errors="replace", timeout=120).stderr
    name, code, found = "?", [], []
    for line in text.splitlines():
        if m := re.match(r'=== Bytecode for "([^"]*)"', line): name = m[1]
        elif m := re.match(r"\s+(?:(\d+)\s+)?(\d+): (?:[0-9a-f]{2} )+\s*(\S+)\s*(.*)$", line):
            if m[2] == "0": code = []; found.append((name, code))
            code.append((int(m[2]), m[3], m[4], int(m[1] or 0)))
    return found


def traps(code):
    at = {c[0]: n for n, c in enumerate(code)}
    line = 0
    for n, (_, op, _, number) in enumerate(code):
        line = number or line
        todo, seen = [n + 1] if op in RAW else [], set()
        while todo:
            k = todo.pop()
            if k in seen or k >= len(code): continue
            seen.add(k); _, then, where, _ = code[k]
            if then in VICTIMS: yield line
            elif KEEPS.match(then):
                if then.startswith("Jump") and (t := re.search(r"\d+", where)) and int(t[0]) in at: todo.append(at[int(t[0])])
                if then != "Jump": todo.append(k + 1)


if __name__ == "__main__":
    with tempfile.TemporaryDirectory() as tmp:      # does it still see the trap?
        with open(tmp + "/Trap.qml", "w") as f: f.write("import QtQml\nQtObject { function trap(c, l) { c.x = 2; for (const f of l) l.forEach(p => p * f) } }\n")
        if not any(list(traps(c)) for _, c in functions(tmp)): sys.exit("jit: this Qt does not show its bytecode as expected, nothing checked")
    n, bad = 0, set()
    for name, code in functions(UI): n += 1; bad |= {(name, line) for line in traps(code)}
    for name, line in sorted(bad): print(f"jit: {name}, line {line}: an assignment to a property right before a block whose variable is captured")
    if bad or n < 1000: sys.exit(f"jit: {len(bad)} traps in {n} functions")
    print(f"jit: ok, {n} functions")
