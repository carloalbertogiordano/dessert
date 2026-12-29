import QtQuick
import "../lib/caravans.js" as Tales

// New Year's Eve: a quarter of an hour of fireworks from midnight, local time, from a town beyond the dunes
Item {
    id: fireworks
    anchors.fill: parent
    readonly property bool eve: root.cfg.calendar.new_year && root.motion && Tales.newYear(root.there(root.now)) !== null
    property bool lit: false                       // this midnight has had its own
    onEveChanged: lit = false
    Timer { running: fireworks.eve && !fireworks.lit; repeat: true; interval: 500; onTriggered: { const s = Tales.newYear(root.there(new Date())); if (s >= 0) { fireworks.lit = true; fireworks.start(900 - s) } } }
    property real lasts: 0                         // seconds before the last rocket
    property real next: 0
    property int turn: 0
    readonly property bool on: lasts > 0 || flying > 0
    property int flying: 0
    property real glow: 0
    property real gx: 0
    property real gy: 0
    property color hue: "#FFD28C"
    readonly property var hues: ["#FFC46A", "#FF6A4A", "#7CE0C4", "#B894FF", "#FF8FB4", "#FFE9B8", "#82B8FF"]
    function start(secs) { lasts = secs; next = 0; for (let i = 0; i < shells.count; i++) shells.itemAt(i).t = 99 }
    function launch() { const s = shells.itemAt(turn++ % shells.count); if (s.t < s.life) return; s.fire(); if (Math.random() < 0.35) { const b = shells.itemAt(turn++ % shells.count); if (b.t >= b.life) b.fire() } }
    Connections {
        target: root; enabled: fireworks.on
        function onBeat(dt) {
            fireworks.lasts -= dt; fireworks.next -= dt
            if (fireworks.lasts > 0 && fireworks.next < 0) { fireworks.launch(); fireworks.next = (fireworks.lasts < 25 ? 0.3 : 0.8) + 2.2 * Math.random() * (fireworks.lasts < 25 ? 0.4 : 1) }
            let n = 0, g = 0, best = 0
            for (let i = 0; i < shells.count; i++) { const s = shells.itemAt(i); if (s.t >= s.life) continue; const was = s.t; s.t += dt; n++; if (was < 0 && s.t >= 0) { fireworks.gx = s.px; fireworks.gy = s.py; fireworks.hue = s.hue; root.tell("fireworks", s.px, 1) } if (s.t > 0) g += Math.exp(-1.6 * s.t) }
            fireworks.flying = n; fireworks.glow = Math.min(1, g)
        }
    }
    Glow { px: fireworks.gx; py: fireworks.gy; ground: root.horizonY; hue: fireworks.hue; strength: 1 * fireworks.glow; reach: root.height * 0.3 }
    Repeater {
        id: shells
        model: 9
        Item {
            id: shell
            property real t: 99                    // below 0: still climbing
            property real px: 0
            property real py: 0
            property real far: 100
            property real lean: 0
            property int kind: 0
            property color hue: "#FFC46A"
            readonly property real life: kind === 1 ? 3.6 : 2.3
            function fire() {
                far = root.height * (0.09 + 0.09 * Math.random()); px = root.width * (0.16 + 0.68 * Math.random()); py = root.height * (0.2 + 0.2 * Math.random()); lean = (Math.random() - 0.5) * far
                kind = Math.random() < 0.55 ? 0 : Math.random() < 0.6 ? 1 : 2; hue = kind === 1 ? "#FFC46A" : fireworks.hues[Math.floor(Math.random() * fireworks.hues.length)]; burst.seed = Math.random() * 40; t = -1.2
            }
            Rectangle {      // the rocket on its way up
                readonly property real q: root.clamp(1 + shell.t / 1.2, 0, 1)
                visible: shell.t < 0; width: 2 * root.height / 1080; height: root.height * 0.05 * (1 - 0.6 * q); radius: width / 2; opacity: 0.75; transformOrigin: Item.Top
                rotation: Math.atan2(shell.lean, root.horizonY + root.height * 0.04 - shell.py) * 57.29578      // it trails behind
                x: shell.px - shell.lean * Math.pow(1 - q, 2); y: root.horizonY + root.height * 0.04 + (shell.py - root.horizonY - root.height * 0.04) * (1 - Math.pow(1 - q, 2))
                gradient: Gradient { GradientStop { position: 0; color: "#FFF0CC" } GradientStop { position: 0.2; color: "#C0FFB870" } GradientStop { position: 1; color: "transparent" } }
            }
            ShaderEffect {
                id: burst
                property real t: Math.max(0, shell.t)
                property real seed: 0
                property real kind: shell.kind
                property real px: 2.5 / Math.max(1, width)
                property vector3d hue: Qt.vector3d(shell.hue.r, shell.hue.g, shell.hue.b)
                property vector3d core: Qt.vector3d(1, 0.96, 0.86)
                width: 2.5 * shell.far; height: width; x: shell.px - width / 2; y: shell.py - height / 2
                visible: shell.t >= 0 && shell.t < shell.life
                fragmentShader: Qt.resolvedUrl("../shaders/firework.frag.qsb")
            }
        }
    }
}
