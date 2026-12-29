import QtQuick

// Sun with a soft radial glow (Canvas: repainted only when its colour changes, once a minute at most), and the Moon in front of it when there is an eclipse
Canvas {
    id: sunItem
    readonly property real r: root.height * 95 / 1080
    readonly property color core: root.mix("#E8D5B7", "#FFF8EC", root.clamp(root.elev / 40, 0, 1))
    readonly property var bite: root.sunBite
    width: 7 * r; height: 7 * r
    x: root.skyX(root.sunPos.azimuth) - width / 2
    y: root.skyY(root.sunHigh) - height / 2
    opacity: root.sunVisible * (1 - 0.6 * root.cloud * root.cloud)
    visible: opacity > 0
    onCoreChanged: requestPaint()
    onBiteChanged: requestPaint()
    onWidthChanged: requestPaint()
    onPaint: {
        const ctx = getContext("2d"), left = bite ? 1 - bite.cover : 1
        ctx.reset()
        const c = width / 2, tone = (q, a) => Qt.rgba(q.r, q.g, q.b, a), glow = (x, y, from, to, q, L) => { const g = ctx.createRadialGradient(x, y, from, x, y, to); for (const [at, a] of L) g.addColorStop(at, tone(q, a)); ctx.fillStyle = g; ctx.fillRect(0, 0, width, height) }
        const air = Math.pow(left, 0.35)
        glow(c, c, r * 0.9, width / 2, core, [[0, 0.28 * air], [0.35, 0.08 * air], [1, 0]])
        if (!bite) { ctx.fillStyle = core; ctx.beginPath(); ctx.arc(c, c, r, 0, 2 * Math.PI); ctx.fill(); return }
        const x = c + bite.x * r, y = c - bite.y * r, far = Math.hypot(bite.x, bite.y), q = root.clamp((bite.cover - 0.985) / 0.015, 0, 1)      // the corona, seen only when next to nothing is left of the Sun
        if (left > 0) {      // what is left: round the Sun from one meeting point to the other, and back along the Moon, which is not seen outside
            const to = Math.atan2(y - c, x - c), a = Math.acos(root.clamp((far * far + 1 - bite.r * bite.r) / (2 * far), -1, 1)), b = Math.acos(root.clamp((far * far + bite.r * bite.r - 1) / (2 * far * bite.r), -1, 1))
            ctx.fillStyle = core; ctx.beginPath(); ctx.arc(c, c, r, to + a, to - a + 2 * Math.PI); ctx.arc(x, y, bite.r * r, to + Math.PI + b, to + Math.PI - b, true); ctx.closePath(); ctx.fill()
        }
        if (q <= 0) return
        const pale = Qt.rgba(1, 0.96, 0.9, 1); ctx.save()
        glow(c, c, r * 0.95, r * 2.1, pale, [[0, 0.75 * q], [0.18, 0.3 * q], [0.5, 0.09 * q], [1, 0]])
        for (const [a, l, w] of [[0.1, 3.1, 0.5], [0.55, 2.2, 0.3], [1.35, 1.7, 0.3], [2.2, 2, 0.3], [2.85, 2.9, 0.42], [3.5, 2.6, 0.4], [4.1, 1.8, 0.3], [4.9, 1.6, 0.32], [5.75, 2.5, 0.38]]) {      // streamers, longest along the equator
            const g = ctx.createRadialGradient(c, c, r, c, c, l * r); g.addColorStop(0, tone(pale, 0.3 * q)); g.addColorStop(0.5, tone(pale, 0.09 * q)); g.addColorStop(1, tone(pale, 0)); ctx.fillStyle = g
            const p = (b, d) => [c + Math.cos(b) * d * r, c + Math.sin(b) * d * r], A = p(a - w, 0.98), B = p(a, l), C = p(a + w, 0.98), D = p(a - w * 0.3, 1.5), E = p(a + w * 0.3, 1.5)
            ctx.beginPath(); ctx.moveTo(A[0], A[1]); ctx.quadraticCurveTo(D[0], D[1], B[0], B[1]); ctx.quadraticCurveTo(E[0], E[1], C[0], C[1]); ctx.closePath(); ctx.fill()
        }
        ctx.fillStyle = root.mix(root.skyColor(0), "#000000", 0.45); ctx.beginPath(); ctx.arc(x, y, bite.r * r, 0, 2 * Math.PI); ctx.fill()
        if (left > 0) {      // the last thread of light, and the diamond on it
            const d = Math.hypot(bite.x, bite.y) || 1, X = c - bite.x / d * r, Y = c + bite.y / d * r, k = Math.min(1, left * 400) * q
            ctx.strokeStyle = tone(core, k); ctx.lineWidth = Math.max(1, r * 0.02); const a = Math.atan2(Y - c, X - c); ctx.beginPath(); ctx.arc(c, c, r, a - 0.5, a + 0.5); ctx.stroke()
            glow(X, Y, 0, r * 0.9, core, [[0, k], [0.1, 0.8 * k], [0.25, 0.22 * k], [1, 0]])
        }
        ctx.restore()
    }
}
