import QtQuick
import "../lib/caravans.js" as Tales

// The great worm, always beyond the farthest dunes: the sand swells, it comes out, goes over and dives again. Everything small takes fright
Item {
    id: worm
    anchors.fill: parent
    readonly property bool ok: root.cfg.animations.worm && root.motion && !root.calm && root.battery === "full" && root.elev > 0
    property bool on: false
    property real t: 0
    property real at: 0
    property real base: 0
    property int dir: 1
    property bool shook: false
    readonly property real u: root.height * 0.00036 * 1.05
    readonly property bool out: on && t > 3.5 && t < 17      // seen above the sand
    function start(x) {
        if (on || !root.field.layers.length) return
        at = x ?? root.width * (0.15 + 0.6 * Math.random()); dir = at < root.width / 2 ? 1 : -1; t = 0; shook = false
        base = crest(at + 150 * u * dir); on = true
    }
    function crest(x) { return Math.min(...root.field.layers.slice(0, 4).map(l => l.crestAt(Math.round(root.clamp(x, 0, root.width) / 2) * 2))) }
    // rare by itself; it feels the steps of the desert people, though they do their best not to be regular
    property real next: 5400 + 9000 * Math.random()
    property bool called: false
    readonly property bool steps: caravan.walking && caravan.visible && !show.on && !!caravan.who?.worm
    onStepsChanged: called = false
    Timer { running: worm.ok && !worm.on; repeat: true; interval: 3000
        onTriggered: { if (worm.steps && !worm.called && caravan.walked > root.width * 0.45) { worm.called = true; if (Math.random() < 0.7) worm.start(caravan.walked > root.width * 0.55 ? root.width * 0.28 : root.width * 0.72) } else if ((worm.next -= 3) < 0) { worm.next = 7200 + 14400 * Math.random(); worm.start() } } }
    Canvas {
        id: easel
        visible: worm.on; width: Math.ceil(760 * worm.u); height: Math.ceil(420 * worm.u)
        x: worm.at - (worm.dir > 0 ? 220 : 540) * worm.u; y: worm.base - 345 * worm.u
        onPaint: { const ctx = getContext("2d"); ctx.reset(); if (!worm.on) return
            const o = show.look(0, 0, 0); if (worm.dir < 0) { ctx.translate(width, 0); ctx.scale(-1, 1) }
            Tales.paintWorm(ctx, 220 * worm.u, 345 * worm.u, o, worm.u, worm.t) }
    }
    Connections { target: root; enabled: worm.on
        function onBeat(dt) { worm.t += dt; if (worm.t > 4 && !worm.shook) { worm.shook = true; skin.slide(); skin.slide(); if (fennec.on && isNaN(fennec.hunter)) fennec.fright = 3 } if (worm.t > 21) worm.on = false; easel.requestPaint() } }
}
