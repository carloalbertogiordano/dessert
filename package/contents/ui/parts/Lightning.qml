import QtQuick

// A thunderstorm, when there really is one: far beyond the dunes, a flash inside the clouds or a bolt, never a flicker. No sound, and never over the desert itself
Item {
    id: lightning
    anchors.fill: parent
    property bool asked: false                     // by "dessert show"
    readonly property bool on: asked || root.storm && root.cfg.animations.thunderstorms && root.motion && !root.calm
    property real px: 0
    property real power: 0
    property int seed: 1
    visible: power > 0.004
    function strike() {
        px = root.width * (0.08 + 0.84 * Math.random()); seed = 1 + Math.floor(Math.random() * 1e6)
        bolt.visible = Math.random() < 0.6; if (bolt.visible) bolt.requestPaint()
        flash.restart(); root.tell("bolt", px, 1)
    }
    Timer { running: lightning.on; repeat: true; interval: 3000; onTriggered: { interval = 7000 + 22000 * Math.random(); lightning.strike() } }
    Timer { running: lightning.asked; interval: 60000; onTriggered: lightning.asked = false }
    SequentialAnimation {      // two soft pulses: nothing that hurts the eyes
        id: flash
        NumberAnimation { target: lightning; property: "power"; to: 1; duration: 90 }
        NumberAnimation { target: lightning; property: "power"; to: 0.35; duration: 170 }
        NumberAnimation { target: lightning; property: "power"; to: 0.8; duration: 120 }
        NumberAnimation { target: lightning; property: "power"; to: 0; duration: 900; easing.type: Easing.OutQuad }
    }
    Canvas {      // the light in the clouds: painted once
        width: root.height * 0.9; height: root.height * 0.55; x: lightning.px - width / 2; y: root.horizonY - height * 0.82
        opacity: lightning.power * (0.3 + 0.35 * root.nightness)
        onWidthChanged: requestPaint()
        onPaint: { const ctx = getContext("2d"), r = width / 2, g = ctx.createRadialGradient(r, r, 0, r, r, r); ctx.reset(); g.addColorStop(0, "rgba(255,240,222,.95)"); g.addColorStop(0.35, "rgba(250,214,190,.4)"); g.addColorStop(1, "rgba(230,180,170,0)"); ctx.scale(1, height / width); ctx.fillStyle = g; ctx.fillRect(0, 0, width, width) }
    }
    Canvas {
        id: bolt
        width: root.height * 0.3; height: root.height * 0.36; x: lightning.px - width / 2; y: root.horizonY - height + root.height * 0.03
        opacity: Math.min(1, lightning.power * 1.3)
        onPaint: {
            const ctx = getContext("2d"); ctx.reset(); let s = lightning.seed; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647
            const line = (a, b, n) => { if (!n) return [a]; const l = Math.hypot(b[0] - a[0], b[1] - a[1]), m = [(a[0] + b[0]) / 2 + (rnd() - 0.5) * l * 0.32, (a[1] + b[1]) / 2 + (rnd() - 0.5) * l * 0.1]; return line(a, m, n - 1).concat(line(m, b, n - 1)) }
            const main = line([width * (0.35 + 0.3 * rnd()), 0], [width * (0.35 + 0.3 * rnd()), height], 6), arms = [0, 1, 2].map(() => { const i = 8 + Math.floor(rnd() * 34), p = main[i], d = rnd() < 0.5 ? -1 : 1; return line(p, [p[0] + d * width * (0.12 + 0.2 * rnd()), p[1] + height * (0.12 + 0.2 * rnd())], 4) })
            const draw = (L, w, a) => { ctx.strokeStyle = "rgba(255,244,230," + a + ")"; ctx.lineWidth = w * root.height / 1080; ctx.lineJoin = "round"; ctx.lineCap = "round"; ctx.beginPath(); L.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.stroke() }
            for (const [w, a] of [[9, 0.08], [4.5, 0.2], [1.8, 1]]) { draw(main, w, a); for (const b of arms) draw(b, w * 0.55, a * 0.7) }
        }
    }
}
