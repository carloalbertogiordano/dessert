import QtQuick
import "../lib/sky.js" as Sky

// The rainbow, when the sun shines on the rain: 42 degrees round the point opposite the sun, so the lower the sun, the higher the bow. With the sun behind the view there is none to be seen
Canvas {
    id: bow
    property bool asked: false                     // by "dessert show"
    readonly property bool on: asked || root.cfg.animations.rainbow && root.sunHigh > 0.5 && root.sunHigh < 41 && root.cloud < 0.85 && (root.rain || root.now.getTime() - root.rainEnd < 40 * 60000)
    readonly property real side: Sky.bearing(root.sunPos.azimuth + 180, root.facing)
    readonly property real low: asked ? root.clamp(root.sunHigh, 4, 22) : root.sunHigh
    readonly property real mid: root.skyX(root.facing + (asked ? root.clamp(side, -45, 45) : side))
    width: root.width; height: Math.ceil(root.horizonY * 1.06)
    opacity: on ? 1 : 0; visible: opacity > 0.01
    Behavior on opacity { NumberAnimation { duration: 9000 } }
    Timer { running: bow.asked; interval: 45000; onTriggered: bow.asked = false }
    readonly property var deps: [visible, Math.round(mid), low.toFixed(1), width]
    onDepsChanged: if (visible) requestPaint()
    onPaint: {
        const ctx = getContext("2d"), q = root.width / 220, k = root.horizonY / 90 / q; ctx.reset(); ctx.translate(mid, root.horizonY * (1 + low / 90)); ctx.scale(1, k)
        const R = 56 * q, g = ctx.createRadialGradient(0, 0, 0, 0, 0, R), at = (deg, c, a) => g.addColorStop(deg / 56, "rgba(" + c + "," + a * 0.62 + ")")
        at(0, "255,244,224", 0.08); at(36, "255,244,224", 0.16); at(39.6, "255,240,224", 0.2); at(40.3, "150,96,190", 0.55); at(40.8, "88,130,210", 0.8); at(41.3, "110,190,130", 0.9); at(41.8, "246,220,110", 1); at(42.2, "244,160,84", 1); at(42.6, "222,92,72", 0.85); at(43.3, "222,92,72", 0)
        at(50, "222,92,72", 0); at(50.7, "222,92,72", 0.26); at(51.6, "246,220,110", 0.28); at(52.4, "110,190,130", 0.22); at(53.4, "120,110,200", 0.16); at(54.4, "150,96,190", 0)      // the second one, paler and the other way round
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, R, 0, 6.2832); ctx.fill()
    }
}
