import QtQuick
import "../lib/life.js" as Life
import "../lib/caravans.js" as Tales

Item {
    id: magi
    anchors.fill: parent
    visible: root.magiAt !== null && root.nightness > 0.02
    opacity: show.on ? 0 : root.nightness * (1 - 0.8 * root.cloud * (root.rain ? 1 : 0.6))
    Behavior on opacity { NumberAnimation { duration: 1500 } }
    readonly property real goal: root.width * (0.24 + 0.49 * Math.min(1, (root.magiAt ?? 0) / 13))
    readonly property bool arrived: root.magiAt >= 13
    property real at: goal
    property real pace: 0
    property real still: 0                         // seconds since the kings were last painted
    property real walked: 1000
    onGoalChanged: if (Math.abs(goal - at) > root.width * 0.03) at = goal      // a new night, or a new screen
    // they rest, looking at the star, and now and then walk on a few steps
    Connections {
        target: root; enabled: magi.visible
        function onBeat(dt) {
            const k = root.lifeK, far = magi.goal - magi.at, want = far > 34 * k || magi.pace > 0 && far > 6 * k ? 1 : 0
            magi.pace += (want - magi.pace) * Math.min(1, dt * 1.5); if (magi.pace < 0.01) magi.pace = 0
            const d = Life.caravanSpeed(k) * 0.6 * magi.pace * dt; magi.at += d; magi.walked += d
            if ((magi.still += dt) > 0.25 || magi.pace > 0) { magi.still = 0; kings.requestPaint() }      // standing, only lamps and cloth stir
        }
    }
    Canvas {
        id: comet
        readonly property real s: root.height * 0.3
        width: s * 1.3; height: s * 1.1; x: root.width * 0.77 - s; y: root.starY(48) - s * 0.8
        opacity: 0.9 + 0.1 * Math.sin(root.clock * 1.7)
        onSChanged: requestPaint()
        onPaint: { const ctx = getContext("2d"); ctx.reset(); Tales.paintComet(ctx, s, s * 0.8, s) }
    }
    Still { spot: root.width * 0.77; props: magi.visible ? [Tales.hut()] : [] }
    Canvas {
        id: kings
        readonly property var who: Tales.feast("magi")
        width: Math.ceil((Tales.caravanUnits(who) + 260) * root.lifeK); height: Math.ceil(420 * root.lifeK)
        x: Math.round(magi.at - width + 130 * root.lifeK)
        y: { let m = root.height; for (let i = 0; i <= 12; i++) m = Math.min(m, root.skyline(Math.max(0, Math.min(root.width, x + width * i / 12)))); return Math.round(m - 190 * root.lifeK) }
        onPaint: {
            const ctx = getContext("2d"), o = show.look(x, y); ctx.reset()
            Tales.paintTroop(ctx, Object.assign(o, { x: magi.at - x, dir: 1, walked: magi.walked, k: root.lifeK, run: 0, go: magi.pace, dim: o.dim * 0.75,
                pose: (i, u) => ({ kneel: magi.arrived && u.t === "person" ? 1 : 0, bow: magi.arrived && u.t === "person" ? 0.5 : 0 }) }), who)
        }
    }
}
