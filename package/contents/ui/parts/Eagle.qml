import QtQuick
import "../lib/life.js" as Life

// The medjay's eagle: it flies faster than he walks, so it goes round and round above him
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
    src: vultureMap.texture; body: 2.2; k: 1.35 * u; visible: false
    onOutChanged: { visible = false; a = 3 + Math.random() }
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
        }
    }
}
