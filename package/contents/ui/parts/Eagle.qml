import QtQuick
import "../lib/life.js" as Life
import "../lib/caravans.js" as Tales
import "../lib/wild.js" as Wild

// The medjay's eagle: it flies faster than he walks, so it goes round and round above him. A fennec in sight is worth a dive
Bird {
    id: eagle
    readonly property var hero: show.on ? show.cast.find(a => a.c?.eagle) ?? null : null
    readonly property int plane: hero ? show.plane : caravan.plane
    readonly property bool out: hero !== null || !show.on && caravan.visible && caravan.walking && !!caravan.who?.eagle
    readonly property real u: root.lifeK * root.sizeOn(plane)
    property real a: 3
    property real t: 0
    property real cx: 0
    property real cy: 0
    parent: root.standOn(plane, hero !== null); z: 1
    src: vultureMap.texture; body: 2.2; k: 1.7 * u; visible: false
    property int hunt: 0                           // 1 down on it, 2 up again, 3 back in the circle with it
    property real h: 0
    property var from: [0, 0]
    onOutChanged: { visible = false; a = 3 + Math.random(); t = hunt = 0; if (out) fennec.next = Math.min(fennec.next, 12 + 12 * Math.random()) }
    Baked {
        id: prey
        parent: eagle.parent; z: 1; on: eagle.hunt > 0
        width: Math.ceil(60 * eagle.u * 1.5); height: Math.ceil(44 * eagle.u * 1.5); key: [eagle.u, root.lifeC]
        paint: ctx => { const q = eagle.u * 1.5; Tales.paintPrey(ctx, 30 * q, 6 * q, q * 0.72, Object.assign(Tales.hourLight(root.elev), root.lifeOn(eagle.plane))) }
    }
    ShaderEffect {
        parent: eagle.parent; z: 1; visible: eagle.visible && eagle.hunt > 1 && prey.ready
        property var src: prey.texture
        readonly property bool west: Math.cos(eagle.heading) < 0
        property vector4d cell: west ? Qt.vector4d(1, 0, -1, 1) : Qt.vector4d(0, 0, 1, 1)
        width: prey.width / 1.5; height: prey.height / 1.5; x: eagle.px - width / 2; y: eagle.py + 2 * eagle.u
        fragmentShader: "../shaders/sprite.frag.qsb"
    }
    Connections {
        target: root; enabled: eagle.out
        function onBeat(dt) {
            const e = eagle, x = e.hero ? show.at + e.hero.x * show.k : caravan.walked, k = e.u, r = (105 + 22 * Life.lifeNoise(e.t * 0.13, 5)) * k, first = !e.visible
            // out of sight until he is well on stage: the circle comes in after him
            const c = x - 190 * k * (1 - root.clamp(x / (700 * k), 0, 1)), g = root.skyline(root.clamp(x, 0, root.width), e.plane)
            e.t += dt; e.a += 74 * k / r * dt; e.cx = c; e.cy = first ? g : e.cy + (g - e.cy) * Math.min(1, dt * 0.5)
            const flap = root.clamp(Math.sin(e.t * 0.55) * 4 - 2.4, 0, 1), w = e.t * 8.5
            e.px = c + r * Math.cos(e.a); e.py = e.cy - (235 + 14 * Math.sin(e.t * 0.31)) * k + r * Math.sin(e.a) * 0.42
            e.heading = e.a + Math.PI / 2; e.bank = -0.5 + 0.06 * Life.lifeNoise(e.t * 0.8, 9)
            e.a1 = 0.16 + 0.5 * flap * Math.sin(w); e.a2 = 0.3 + 0.62 * flap * Math.sin(w - 0.8); e.fold = 0.05 + 0.5 * flap * Math.max(0, Math.cos(w)); e.visible = true
            if (e.hunt === 0 && e.t > 5 && fennec.on && fennec.plane === e.plane && fennec.px > 60 && fennec.px < root.width - 60 && Math.abs(fennec.px - e.px) < 620 * k) { e.hunt = 1; e.h = 0; e.from = [e.px, e.py] }
            if (e.hunt === 1) {
                if (!fennec.on) { e.hunt = 2; e.h = 0; e.from = [e.px, e.py]; return }
                e.h = Math.min(1, e.h + dt / 2.3); if (e.h > 0.45) fennec.hunter = e.px
                const to = [fennec.px, root.skyline(root.clamp(fennec.px, 0, root.width), e.plane) - 22 * k], p = Wild.dive(e.from, to, e.h), open = root.clamp((e.h - 0.8) / 0.2, 0, 1); e.px = p[0]; e.py = p[1]
                e.heading = to[0] > e.from[0] ? 0.15 : Math.PI - 0.15; e.bank = 0; e.a1 = 0.25 + 0.55 * open; e.a2 = 0.1 + 0.8 * open; e.fold = 1.1 * (1 - open)
                if (e.h >= 1) { fennec.taken(); e.hunt = 2; e.h = 0; e.from = p }
            } else if (e.hunt === 2) {
                e.h = Math.min(1, e.h + dt / 4.5); const q = e.h * e.h * (3 - 2 * e.h), X = e.from[0] + (e.px - e.from[0]) * q; e.heading = e.h < 0.75 ? (e.px > e.from[0] ? -0.3 : Math.PI + 0.3) : e.heading
                e.py = e.from[1] + (e.py - e.from[1]) * q; e.px = X; e.bank *= q; e.a1 = 0.2 + 0.55 * Math.sin(w * 1.5); e.a2 = 0.35 + 0.65 * Math.sin(w * 1.5 - 0.8); if (e.h >= 1) e.hunt = 3
            }
        }
    }
}
