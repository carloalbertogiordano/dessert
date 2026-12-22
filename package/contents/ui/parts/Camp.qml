import QtQuick
import "../lib/life.js" as Life

// Night camp around a fire, on the flattest spot of the skyline
Item {
    id: camp
    readonly property real k: root.lifeK
    property real spot: 0                 // chosen once a night: the dunes move, the camp does not hop
    readonly property bool ready: visible && root.field.layers.length > 0
    function pick() { if (ready) spot = Life.campSpot(x => root.skyline(x), root.width * 0.12, root.width * 0.85, k) }
    onReadyChanged: pick()
    onKChanged: pick()
    width: 920 * k; height: 700 * k
    x: Math.round(spot - width / 2); y: Math.round(root.skyline(spot) - height / 2)
    opacity: root.cfg.animations.night_camp && root.magiAt === null ? root.clamp((-root.elev - 3) / 4, 0, 1) : 0
    visible: opacity > 0
    ShaderEffect {
        anchors.fill: parent
        property real t: root.clock
        property real wind: root.clamp(root.windVx, -18, 18)
        property vector2d box: Qt.vector2d(920, 700)
        fragmentShader: "../shaders/fire.frag.qsb"
    }
    Canvas {
        anchors.fill: parent
        readonly property string key: JSON.stringify([root.lifeC.dark, camp.spot, camp.k])
        onKeyChanged: requestPaint()
        onPaint: {
            const ctx = getContext("2d"); ctx.reset()
            const dx = camp.x, dy = camp.y
            Life.paintCamp(ctx, { x: camp.spot - dx, k: camp.k, ground: x => root.skyline(x + dx) - dy, dark: root.lifeC.dark })
        }
    }
}
