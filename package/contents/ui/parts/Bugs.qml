import QtQuick
import "../lib/caravans.js" as Tales
import "../lib/wild.js" as Wild

// Insects on the front dune: common, on a clock of their own, two parties at most
Item {
    id: bugs
    anchors.fill: parent
    readonly property bool ok: root.cfg.animations.insects && root.motion && !root.calm && root.battery === "full" && !root.rain && root.field.layers.length > 4
    readonly property real k: root.height / 1440 * 1.15
    readonly property bool on: a.bug !== null || b.bug !== null
    property real next: 6
    readonly property var rows: ["scarab", "ants", "scorpion", "hopper", "ball"]
    function leave() { a.bug = b.bug = null }
    function start(kind) {
        const free = !a.bug ? a : !b.bug ? b : null, day = root.elev > -2, F = root.field.layers[4]; if (!free || !F) return
        const L = day ? ["scarab", "ants", "ants", "hopper", "hopper"] : ["scorpion", "scorpion", "scarab"], path = Wild.bugPath(root.width, root.height, x => F.crestAt(Math.round(x / 2) * 2), Math.random); if (!path) return
        free.bug = Wild.bugNew(kind || L[Math.floor(Math.random() * L.length)], path, k, Math.random); free.tick++
    }
    Timer { running: bugs.ok; repeat: true; interval: 2000; onTriggered: if ((bugs.next -= 2) < 0) { bugs.next = 15 + 35 * Math.random(); bugs.start() } }
    Baked {
        id: sheet
        readonly property real q: bugs.k * 1.6
        on: bugs.on || bugs.ok; width: Math.ceil(4 * 72 * q); height: Math.ceil(5 * 44 * q); key: [q, root.lifeC]
        paint: ctx => { const o = Object.assign(Tales.hourLight(root.elev), root.lifeOn(3)); bugs.rows.forEach((n, r) => { for (let f = 0; f < 4; f++) Tales.paintBug(ctx, (f * 72 + 36) * q, (r * 44 + 34) * q, q, o, n, f) }) }
    }
    component Party: Item {
        id: party
        property var bug: null
        property int tick: 0
        property Party other: null
        readonly property var at: { tick; return bug ? Wild.bugAt(bug.path, bug.s) : null }
        visible: bug !== null && sheet.ready
        Repeater {
            model: party.bug?.n ?? 0
            ShaderEffect {
                required property int index
                readonly property var b: party.bug
                readonly property bool ball: index === 1 && b?.kind === "scarab"
                readonly property real back: ball ? -22 : index * 15 + 4 * ((index * 0.618) % 1)
                readonly property var p: { party.tick; if (!b) return [0, 0, 0]; const p = Wild.bugAt(b.path, b.s - back * b.k), q = b.kind === "ants" ? party.other.at : null; if (q) p[1] += Wild.aside(p, q, b.k); return p }
                readonly property int pose: { party.tick; return !b || ball ? 0 : b.kind === "hopper" ? (b.hop > 0 ? 2 : 0) : (Math.floor(b.s / (4.5 * b.k)) + index + 400) % 4 }
                property var src: sheet.texture
                property vector4d cell: { const r = bugs.rows.indexOf(ball ? "ball" : b?.kind ?? "ants") / 5; return (b?.path.dir ?? 1) > 0 ? Qt.vector4d(pose / 4, r, 0.25, 0.2) : Qt.vector4d((pose + 1) / 4, r, -0.25, 0.2) }
                width: 72 * bugs.k; height: 44 * bugs.k
                x: p[0] - 36 * bugs.k; y: p[1] - 34 * bugs.k - (b?.z ?? 0) + (index ? 1.5 * Math.sin(index * 1.7) * bugs.k : 0)
                transform: [Rotation { origin.x: 36 * bugs.k; origin.y: (ball ? 23.5 : 34) * bugs.k; angle: ball ? (party.tick, (b?.s ?? 0) / (10.5 * bugs.k) * 57.3 * b.path.dir) : p[2] * 57.3 }]
                fragmentShader: "../shaders/sprite.frag.qsb"
            }
        }
        function step(dt) {
            const p = at, q = other.at; let near = worm.out && worm.t < 6 ? 0 : q ? Math.hypot(p[0] - q[0], p[1] - q[1]) : 1e9
            bug.foe = q !== null && other.bug.kind === "scorpion" && near < 130 * bugs.k
            for (const x of root.folk(3)) near = Math.min(near, Math.hypot(p[0] - x, p[1] - root.skyline(x, 3)) * 0.5)
            if (!Wild.bugStep(bug, dt, near, Math.random)) bug = null; tick++
        }
    }
    Party { id: a; other: b }
    Party { id: b; other: a }
    Connections { target: root; enabled: bugs.on; function onBeat(dt) { if (a.bug) a.step(dt); if (b.bug) b.step(dt) } }
}
