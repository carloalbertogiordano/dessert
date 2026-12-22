import QtQuick
import "../lib/sky.js" as Sky

// Moon: real phase; position stylised opposite to the sun
Canvas {
    id: moonItem
    readonly property real r: root.height * 46 / 1080
    readonly property real illum: root.moonInfo.illumination
    readonly property bool waxing: root.moonInfo.waxing
    width: 6 * r; height: 6 * r
    x: root.clamp(root.skyX((root.sunPos.azimuth + 180) % 360), root.width * 0.3, root.width * 0.85) - width / 2
    y: root.skyY(Math.min(55, -root.elev * 0.8)) - height / 2
    opacity: root.nightness * (1 - 0.95 * root.cloud)
    visible: opacity > 0.01 && illum > 0.02
    onIllumChanged: requestPaint()
    onWaxingChanged: requestPaint()
    onPaint: {
        const ctx = getContext("2d")
        ctx.reset()
        const cx = width / 2, cy = height / 2, r = moonItem.r
        // halo
        const g = ctx.createRadialGradient(cx, cy, r * 0.8, cx, cy, width / 2)
        g.addColorStop(0, Qt.rgba(232 / 255, 213 / 255, 183 / 255, 0.16))
        g.addColorStop(0.4, Qt.rgba(232 / 255, 213 / 255, 183 / 255, 0.04))
        g.addColorStop(1, Qt.rgba(232 / 255, 213 / 255, 183 / 255, 0))
        ctx.fillStyle = g
        ctx.fillRect(0, 0, width, height)
        // lit part: outer half circle on the lit side + terminator half-ellipse
        const side = waxing ? 1 : -1
        const k = 1 - 2 * illum   // 1 = new, 0 = half, -1 = full
        ctx.fillStyle = "#E8D5B7"
        ctx.beginPath()
        ctx.moveTo(cx, cy - r)
        for (let a = -90; a <= 90; a += 5) {
            const t = a * Math.PI / 180
            ctx.lineTo(cx + side * r * Math.cos(t), cy + r * Math.sin(t))
        }
        for (let a = 90; a >= -90; a -= 5) {
            const t = a * Math.PI / 180
            ctx.lineTo(cx + side * k * r * Math.cos(t), cy + r * Math.sin(t))
        }
        ctx.closePath(); ctx.fill()
    }
    // an eclipse, when there really is one: the shadow of the Earth, copper red inside
    Canvas {
        anchors.fill: parent
        readonly property var e: root.cfg.animations.eclipses && moonItem.visible ? Sky.eclipse(root.when()) : null
        visible: e !== null
        onEChanged: requestPaint()
        onPaint: {
            const ctx = getContext("2d"), c = width / 2, r = moonItem.r; ctx.reset(); if (!e) return
            ctx.beginPath(); ctx.arc(c, c, r + 0.5, 0, 6.2832); ctx.clip()
            const x = c - e.x * r, y = c + e.y * r, u = e.umbra * r, g = ctx.createRadialGradient(x, y, 0, x, y, u * 1.12)      // looking south, east is on the left
            g.addColorStop(0, "rgba(58,16,10,.94)"); g.addColorStop(0.6, "rgba(104,34,18,.9)"); g.addColorStop(0.87, "rgba(120,58,34,.88)"); g.addColorStop(0.93, "rgba(40,24,22,.7)"); g.addColorStop(1, "rgba(20,12,14,0)")
            ctx.fillStyle = g; ctx.fillRect(0, 0, width, height)
        }
    }
}
