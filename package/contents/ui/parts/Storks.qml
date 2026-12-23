import QtQuick
import "../lib/life.js" as Life

Item {
    id: storks
    readonly property real k: root.height / 1080 * 1.35
    readonly property bool ok: root.cfg.animations.storks && !root.calm && root.motion && root.elev > 0 && root.wind < 45 && !root.rain
    property bool flying: false
    property real lead: 0
    property real y0: 0.36
    visible: flying
    Timer {
        running: storks.ok && !storks.flying; repeat: true; interval: 60000
        onTriggered: {
            if (root.taken) { interval = 40000; return }
            interval = 240000 + Math.random() * 300000
            storks.lead = -30 * storks.k; storks.y0 = 0.32 + Math.random() * 0.12; storks.flying = true
        }
    }
    Repeater {
        id: flock
        model: 9
        Bird { src: storkMap.texture; body: 1.8; k: storks.k * 0.8; heading: 0.1 }
    }
    Connections {
        target: root; enabled: storks.flying
        function onBeat(dt) {
            storks.lead += 36 * storks.k * dt
            const y = root.height * storks.y0 + (0.5 - storks.lead / root.width) * 30 * storks.k
            for (let i = 0; i < flock.count; i++) {
                const s = Life.storkAt(root.clock + 100, i, storks.k), it = flock.itemAt(i)
                it.px = storks.lead + s.x; it.py = y + s.y; it.a1 = s.a1; it.a2 = s.a2; it.fold = s.fold; it.bank = s.bank
            }
            if (storks.lead > root.width + 260 * storks.k) storks.flying = false
        }
    }
}
