import QtQuick
import "../lib/life.js" as Life

Bird {
    id: vulture
    readonly property bool ok: root.cfg.animations.vulture && !root.calm && root.motion && root.elev > 6 && root.wind < 40 && !root.rain
    property var b: null
    src: vultureMap.texture; body: 2.2
    visible: b !== null
    function start() { b = Life.vultureNew(root.width, root.height, root.height / 1080) }
    Timer {
        running: vulture.ok && !vulture.visible; repeat: true; interval: 20000
        onTriggered: { if (storks.flying || eagle.out) { interval = 25000; return } interval = 180000 + Math.random() * 300000; vulture.start() }
    }
    Connections {
        target: root; enabled: vulture.visible
        function onBeat(dt) {
            const b = vulture.b
            Life.vultureStep(b, dt, root.clamp(root.windVx * 0.12, -5, 5) * b.s)
            vulture.k = 1.05 * b.s * (1 + b.d / (1300 * b.s)); vulture.px = b.x; vulture.py = b.z + b.d * 0.42 + root.height * 0.72
            vulture.heading = b.h; vulture.bank = b.bank; vulture.a1 = b.a1; vulture.a2 = b.a2; vulture.fold = b.fold
            if (b.gone) vulture.b = null
        }
    }
}
