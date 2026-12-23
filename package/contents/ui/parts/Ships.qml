import QtQuick
import "../lib/caravans.js" as Tales

// Somebody else's traffic, high over the desert: a freighter, a small fast one, a flyer with the wings of an insect. By night they have their lights on
Item {
    id: ships
    anchors.fill: parent
    readonly property bool ok: root.cfg.animations.spaceships && root.motion && !root.calm && root.battery === "full"
    property bool on: false
    property string kind: "scout"
    property string last: ""                       // the one before
    property int dir: 1
    property real px: 0
    property real y0: 0
    property real climb: 0
    property real age: 0
    property real next: 240
    readonly property var kinds: ({ carrier: { v: 34, w: 400, h: 110, size: 1.5 }, scout: { v: 420, w: 300, h: 90, size: 1.3 }, thopter: { v: 150, w: 190, h: 170, size: 1.5 } })
    readonly property var m: kinds[kind]
    readonly property real k: root.height * 0.00036 * m.size
    readonly property real py: y0 + climb * (px / root.width - 0.5)
    readonly property bool lit: glowK > 0.2                 // they have their lights on: everybody can see them
    readonly property real glowK: on ? root.nightness : 0
    readonly property bool low: on && kind === "thopter"
    function start(what) {
        if (on) return
        const L = ["carrier", "scout", "scout", "thopter", "thopter"].filter(n => n !== last)      // never the same twice in a row
        kind = last = kinds[what] ? what : L[Math.floor(Math.random() * L.length)]; dir = Math.random() < 0.5 ? 1 : -1; age = 0
        px = dir > 0 ? -m.w * k / 2 : root.width + m.w * k / 2; y0 = root.height * (kind === "thopter" ? 0.36 + 0.08 * Math.random() : 0.1 + 0.2 * Math.random()); climb = root.height * (Math.random() - 0.5) * (kind === "scout" ? 0.12 : 0.04); on = true
    }
    Timer { running: ships.ok && !ships.on; repeat: true; interval: 3000; onTriggered: if ((ships.next -= 3) < 0) { ships.next = 480 + 720 * Math.random(); ships.start() } }
    Glow { px: ships.px + ({ carrier: -20, scout: 0, thopter: 20 })[ships.kind] * ships.dir * ships.k; py: ships.py; ground: root.skyline(root.clamp(px, 0, root.width), 2); strength: ships.glowK * (hull.ready ? 1 : 0); hue: ({ carrier: "#FFC68A", scout: "#B4DCFF", thopter: "#FFE2B0" })[ships.kind]; reach: root.height * (ships.kind === "carrier" ? 0.3 : 0.24) }
    Baked {
        id: hull
        readonly property real q: ships.k * 1.5
        readonly property int poses: ships.kind === "thopter" ? 4 : 1
        on: ships.on; width: Math.ceil(ships.m.w * q * poses); height: Math.ceil(ships.m.h * q); key: [ships.kind, ships.on, q, root.lifeC, Math.round(root.nightness * 20)]
        paint: ctx => { for (let f = 0; f < poses; f++) Tales.paintShip(ctx, (f + 0.5) * ships.m.w * q, height * 0.55, q, Object.assign(Tales.hourLight(root.elev), root.lifeC), root.nightness, ships.kind, f) }
    }
    ShaderEffect {
        visible: ships.on && hull.ready
        property var src: hull.texture
        readonly property int f: Math.floor(ships.age * 19) % hull.poses
        property vector4d cell: ships.dir > 0 ? Qt.vector4d(f / hull.poses, 0, 1 / hull.poses, 1) : Qt.vector4d((f + 1) / hull.poses, 0, -1 / hull.poses, 1)
        width: ships.m.w * ships.k; height: ships.m.h * ships.k; x: ships.px - width / 2; y: ships.py - height * 0.55 + (ships.low ? 3 * Math.sin(ships.age * 1.7) : 0)
        fragmentShader: "../shaders/sprite.frag.qsb"
        Rectangle {      // the one that blinks
            readonly property var p: ({ carrier: [95, 44], scout: [-46, -15], thopter: [-52, 3] })[ships.kind]
            width: 3.4 * ships.k; height: width; radius: width / 2; color: "#ff5a40"; visible: ships.age % 1.4 < 0.7
            x: parent.width / 2 + p[0] * ships.dir * ships.k - width / 2; y: parent.height * 0.55 - p[1] * ships.k - width / 2
        }
    }
    Connections { target: root; enabled: ships.on; function onBeat(dt) { ships.age += dt; ships.px += ships.dir * ships.m.v * ships.k * dt; if (ships.dir > 0 ? ships.px > root.width + ships.m.w * ships.k / 2 : ships.px < -ships.m.w * ships.k / 2) ships.on = false } }
}
