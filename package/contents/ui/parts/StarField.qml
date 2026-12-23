import QtQuick
import "../lib/stars.js" as Stars

Canvas {
    id: stars
    width: root.width; height: Math.ceil(root.horizonY)      // none below the horizon
    opacity: root.nightness * (1 - 0.85 * root.cloud)
    visible: opacity > 0.01
    readonly property var tick: [root.now, root.lat]
    onTickChanged: if (visible) requestPaint()
    onVisibleChanged: if (visible) requestPaint()
    onWidthChanged: requestPaint()
    onPaint: {
        const ctx = getContext("2d")
        ctx.reset()
        const L = Stars.lst(root.when(), root.lon), s = root.height / 1080
        for (const [ra, dec, mag] of Stars.catalogue()) {
            const [alt, az] = Stars.altAz(ra, dec, L, root.lat)
            if (alt < 1) continue
            const x = root.skyX(az)
            if (x < -4 || x > width + 4) continue
            const r = (mag < 0.5 ? 2.3 : mag < 1.5 ? 1.8 : mag < 2.5 ? 1.4 : mag < 3.6 ? 1.05 : 0.7) * s
            const a = root.clamp(1.12 - mag * 0.16, 0.18, 1) * root.clamp(alt / 14, 0.3, 1)
            ctx.fillStyle = Qt.rgba(245 / 255, 237 / 255, 216 / 255, a)
            ctx.beginPath(); ctx.arc(x, root.starY(alt), r, 0, 2 * Math.PI); ctx.fill()
        }
    }
}
