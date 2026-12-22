import QtQuick

// Sun with a soft radial glow (Canvas: repainted only when its colour changes, once a minute at most)
Canvas {
    id: sunItem
    readonly property real r: root.height * 95 / 1080
    readonly property color core: root.mix("#E8D5B7", "#FFF8EC", root.clamp(root.elev / 40, 0, 1))
    width: 7 * r; height: 7 * r
    x: root.skyX(root.sunPos.azimuth) - width / 2
    y: root.skyY(root.elev) - height / 2
    opacity: root.sunVisible * (1 - 0.6 * root.cloud * root.cloud)
    visible: opacity > 0
    onCoreChanged: requestPaint()
    onWidthChanged: requestPaint()
    onPaint: {
        const ctx = getContext("2d")
        ctx.reset()
        const c = width / 2
        const g = ctx.createRadialGradient(c, c, r * 0.9, c, c, width / 2)
        g.addColorStop(0, Qt.rgba(core.r, core.g, core.b, 0.28))
        g.addColorStop(0.35, Qt.rgba(core.r, core.g, core.b, 0.08))
        g.addColorStop(1, Qt.rgba(core.r, core.g, core.b, 0))
        ctx.fillStyle = g
        ctx.fillRect(0, 0, width, height)
        ctx.fillStyle = core
        ctx.beginPath(); ctx.arc(c, c, r, 0, 2 * Math.PI); ctx.fill()
    }
}
