import QtQuick
import "../lib/life.js" as Life

// Night camp around a fire, on the flattest spot of the skyline
Item {
    id: camp
    readonly property real k: root.lifeK
    property real spot: 0                 // chosen once a night: the dunes move, the camp does not hop
    readonly property bool ready: visible && root.field.layers.length > 0
    function pick() { if (ready) spot = Life.campSpot(x => root.skyline(x), root.width * 0.12, root.width * 0.85, k, root.poolAt, root.poolHalf + 340 * k) }
    readonly property var wet: root.poolAt
    onWetChanged: Qt.callLater(pick)
    onReadyChanged: Qt.callLater(pick)      // not while what depends on the spot is being worked out
    onKChanged: Qt.callLater(pick)
    width: 920 * k; height: 700 * k
    x: Math.round(spot - width / 2); y: Math.round(root.skyline(spot) - height / 2)
    opacity: root.cfg.animations.night_camp && root.magiAt === null ? root.clamp((-root.sunHigh - 3) / 4, 0, 1) : 0
    visible: opacity > 0
    ShaderEffect {
        anchors.fill: parent
        property real t: root.clock
        property real wind: root.clamp(root.windVx, -18, 18)
        property vector2d box: Qt.vector2d(920, 700)
        fragmentShader: "../shaders/fire.frag.qsb"
    }
    // a shooting star: one of the two by the fire points at it
    property real awe: 99
    function wonder() { if (visible && awe > 60) awe = 0 }
    Connections { target: root; enabled: camp.visible; function onBeat(dt) { camp.awe += dt } }
    Canvas {
        anchors.fill: parent
        readonly property real point: Math.round(20 * root.clamp(Math.min(camp.awe / 0.6, (4.5 - camp.awe) / 0.7), 0, 1)) / 20
        readonly property string key: JSON.stringify([root.lifeC.dark, camp.spot, camp.k, point])
        onKeyChanged: requestPaint()
        onPaint: {
            const ctx = getContext("2d"); ctx.reset()
            const dx = camp.x, dy = camp.y
            Life.paintCamp(ctx, { x: camp.spot - dx, k: camp.k, ground: x => root.skyline(x + dx) - dy, dark: root.lifeC.dark, point: point })
        }
    }
}
