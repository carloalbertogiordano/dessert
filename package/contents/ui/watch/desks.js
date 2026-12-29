// A script for KWin, put there by Desks.qml: every virtual desktop but the one in use has a background window of its own, a picture; the window of Plasma, where the desert lives, is on those that have none.
// A picture says which desktop it is for by its height: 4 pixels more than the screen for the first, 8 for the second... It is painted under the live one, on the desktop in use, and only then goes to its own:
// a window that has never been painted would be when it slides in, and that is a jerk
const pictures = new Map()      // id of the window -> { desk: number of its desktop, home: it is there }
const id = w => String(w.internalId), ours = w => w.desktopWindow && w.resourceClass === "plasmashell" && w.output
const here = w => workspace.currentDesktopForScreen ? workspace.currentDesktopForScreen(w.output) : workspace.currentDesktop
const after = (ms, f) => { const t = new QTimer(); t.singleShot = true; t.interval = ms; t.timeout.connect(f); return t }
const same = (a, b) => a.length === b.length && a.every(d => b.includes(d))
function place() {
    const all = workspace.windowList().filter(ours)
    for (const w of all) if (!pictures.has(id(w))) {
        const own = all.filter(p => p.output === w.output && pictures.get(id(p))?.home)
        if (!own.length) { if (!w.onAllDesktops) w.onAllDesktops = true; continue }
        const now = here(w), want = workspace.desktops.filter(d => d === now || !own.some(p => p.desktops.includes(d)))
        if (w.onAllDesktops || !same(w.desktops, want)) {
            workspace.raiseWindow(w); for (const p of own) if (p.desktops.includes(now)) workspace.raiseWindow(p)      // the picture stays on top until it goes
            w.desktops = want
        }
    }
}
const young = new Map()      // id -> what takes it home
const veil = (output, how) => { for (const w of workspace.windowList()) if (ours(w) && w.output === output && !pictures.has(id(w))) w.opacity = how }
function settle(w) {
    const p = pictures.get(id(w)); if (!p || p.home) return
    p.timer.stop(); young.delete(id(w)); veil(w.output, 1)
    const d = workspace.desktops[p.desk]; if (!d) return
    p.home = true; workspace.raiseWindow(w); w.desktops = [d]
}
function note(w) {
    const n = ours(w) ? Math.round((w.frameGeometry.height - w.output.geometry.height) / 4) : 0
    if (n < 1 || pictures.has(id(w))) return
    pictures.set(id(w), { desk: n - 1, home: false })
    const all = workspace.windowList().filter(ours), now = here(w)
    for (const m of all) if (m.output === w.output && !pictures.has(id(m))) workspace.raiseWindow(m)
    for (const m of all) if (m.output === w.output && pictures.get(id(m))?.home && m.desktops.includes(now)) workspace.raiseWindow(m)
    w.desktops = [now]
    // KWin does not tell a window that is covered that it has been seen, and Qt would paint it again when it slides in. So the live one lets through what no eye can see, and the screen is kept going for a moment
    let beats = 0; const p = pictures.get(id(w)), t = p.timer = new QTimer()
    t.interval = 40; t.timeout.connect(() => { if (++beats < 15) { veil(w.output, beats % 2 ? 0.998 : 0.997); return } settle(w); place() })
    veil(w.output, 0.998)
    young.set(id(w), () => settle(w)); t.start()
}
const slid = after(600, place)
workspace.windowAdded.connect(w => { if (!ours(w)) return; note(w); if (!pictures.has(id(w))) slid.start() })
workspace.windowRemoved.connect(w => { pictures.get(id(w))?.timer?.stop(); young.delete(id(w)); if (pictures.delete(id(w))) place() })
workspace.currentDesktopChanged.connect(() => { young.forEach(home => home()); slid.start() })      // while they slide the live one stays where it is
workspace.desktopsChanged.connect(() => slid.start())
workspace.windowList().forEach(note); slid.start()
