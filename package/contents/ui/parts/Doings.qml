import QtQuick
import "../lib/doings.js" as Doings
import "../lib/caravans.js" as Tales

// What happens in a landscape and nowhere else (lib/doings.js): one thing every couple of minutes, and what a place answers to whoever passes. Some of it behind the nearer dunes, some on the middle ones
Item {
    id: doings
    anchors.fill: parent
    property var what: null                        // one of Doings.all()
    property real t: 0
    property real next: 60
    property bool guest: false                     // that landscape is here only for it
    property var look: null
    property string last: ""
    readonly property bool on: what !== null
    readonly property bool behind: on && !what.near
    readonly property bool ok: root.cfg.animations.curiosities && root.motion && !root.calm && root.battery === "full"
    readonly property var land: root.land
    onLandChanged: { what = null; next = 40 + 80 * Math.random() }
    function start(id) {
        const d = Doings.named(id); if (!d) return false
        what = null; if (!d.land.includes(root.land)) { guest = !root.landTry; root.landTry = d.land[0] }
        if (d.night && root.sunHigh > -8) root.pretend(23, 100)
        begin(d)
        return true
    }
    function begin(d) {
        if (!root.field.layers.length) return
        root.asked = true; t = 0; dry = 1; look = root.landLook(); count++; what = d
        if (root.sunHigh < -4) camp.wonder()
    }
    function end() {
        const mate = what.mate; what = null; next = 80 + 130 * Math.random()
        if (mate && !passing && !guest && !caravan.recent.slice(-4).includes(mate)) { follow.id = mate; follow.restart() }
        if (guest) { guest = false; root.landTry = "" }
    }

    // ---- they and whoever passes: each has something to say to the other ----
    property int count: 0
    readonly property bool seen: on && t > (what.seen ?? 1.5)
    property real hush: 0                          // seconds before a place answers again
    property var met: null                         // the caravan whose companion has come already
    readonly property bool passing: caravan.visible && caravan.walking && caravan.walked > 0
    function gap(x) { return passing ? Math.max(caravan.walked - caravan.len - x, x - caravan.walked, 0) / root.lifeK : 1e9 }      // from the caravan, in units
    function possible(d) { return d.land.includes(root.land) && (d.night === undefined || d.night === root.sunHigh < -8) }
    function where(d) { return Doings.stage(d.id, root.width, root.height, root.field, 0, root.lifeK, root.land).at }
    // the companion of the caravan that is passing, or what the place has to say to it
    function answer() {
        if (!passing || !root.field.layers.length) return null
        const c = caravan.who, mate = c && met !== c && caravan.walked > root.width * 0.3 ? Doings.all().find(d => d.mate === c.id && possible(d)) : null
        if (mate) { met = c; return mate }
        const hail = hush > 0 ? null : Doings.all().find(d => d.hail && possible(d) && gap(where(d)) < d.hail)
        if (hail) hush = 100 + 80 * Math.random()
        return hail ?? null
    }
    // something by itself: not the same twice in a row, and nobody shy with a caravan near
    function chance() {
        const L = Doings.all().filter(d => !d.hail && possible(d) && d.id !== last && !(d.shy && gap(where(d)) < 3 * d.shy)), d = L[Math.floor(Math.random() * L.length)]
        if (d) last = d.id; else next = 600
        return d ?? null
    }
    Timer {
        running: doings.ok && !doings.on; repeat: true; interval: 3000
        onTriggered: {
            doings.hush -= 3; doings.next -= 3; if (show.on) return
            const d = doings.answer() ?? (doings.next > 0 ? null : doings.chance()); if (d) doings.begin(d)
        }
    }
    Timer {      // when it is over, the caravan it belongs with sets out
        id: follow
        property string id
        interval: 5000
        onTriggered: {
            const g = root.cfg.caravans[id] === false ? null : Tales.called(id)
            if (!g || g.land !== root.land || doings.passing || doings.guest || show.on || root.sunHigh < -1 && !caravan.nights) return
            caravan.depart(g, 1); doings.met = caravan.who
        }
    }

    // ---- on the screen ----
    readonly property var stage: on ? Doings.stage(what.id, root.width, root.height, root.field, t, root.lifeK, root.land) : null
    property real dry: 0                           // seconds since the last painting
    Connections { target: root; function onLifeCChanged() { if (doings.on) doings.look = root.landLook() } }
    Canvas {
        id: easel
        parent: doings.on && doings.what.near ? midStage : doings
        visible: doings.on
        x: doings.stage ? Math.floor(doings.stage.box[0]) : 0; y: doings.stage ? Math.floor(doings.stage.box[1]) : 0
        width: doings.stage ? Math.ceil(doings.stage.box[2]) : 0; height: doings.stage ? Math.ceil(doings.stage.box[3]) : 0
        onPaint: {
            const ctx = getContext("2d"), S = doings.stage; ctx.reset(); if (!S) return
            const to = doings.passing && caravan.walked - caravan.len / 2 < S.at ? -1 : 1
            ctx.translate(-x, -y); Doings.paint(ctx, doings.what.id, S, Object.assign({}, doings.look, { t: root.clock, wind: root.wind, to: to }), doings.t)
        }
    }
    Connections {
        target: root; enabled: doings.on
        function onBeat(dt) {
            doings.t += dt; const S = doings.stage, shy = doings.what.shy
            if (shy && doings.t < S.flee && doings.t > S.calm && (doings.gap(S.at) < shy || worm.out || ships.on && ships.low)) doings.t = S.flee
            if (doings.t > S.secs) { doings.end(); return }
            doings.dry += dt; if (doings.what.heavy && doings.dry < 0.045) return      // the big ones that stay where they are do not need every beat when a bird wants thirty a second
            doings.dry = 0; easel.requestPaint()
        }
    }
}
