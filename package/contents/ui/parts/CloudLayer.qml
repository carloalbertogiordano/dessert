import QtQuick
import "../lib/clouds.js" as Clouds

Item {
    id: clouds
    anchors.fill: parent
    visible: root.cloud > 0.04 && root.cfg.animations.clouds
    clip: true
    property real pos: 0
    Connections { target: root; enabled: clouds.visible; function onBeat(dt) { clouds.pos += root.windVx * 0.4 * dt * root.height / 1080 } }
    Canvas {
        id: cloudCanvas
        width: root.width; height: root.height * 0.62
        x: Math.floor(((clouds.pos % width) + width) % width) - width      // whole pixels: the two halves meet
        readonly property int level: Math.round(root.cloud * 20) + (root.rain ? 100 : 0)
        opacity: 0.92 - 0.12 * root.nightness
        readonly property var tick: [root.now, root.lat]
        onLevelChanged: requestPaint()
        onTickChanged: requestPaint()
        onWidthChanged: requestPaint()
        onPaint: {
            const ctx = getContext("2d"); ctx.reset()
            Clouds.paintClouds(ctx, root.width, root.height, {
                cover: root.cloud, elev: root.elev, seed: 5,
                virga: root.rain ? 0.4 + 0.6 * root.cloud : 0, slant: root.clamp(root.windVx / 60, -0.35, 0.35),
                W: root.width, shift: cloudCanvas.x,
                moonX: moonItem.x + moonItem.width / 2, moonK: root.nightness * moonItem.illum,
                sunX: root.skyX(root.sunPos.azimuth), horizonY: root.horizonY
            })
        }
    }
    ShaderEffect {      // the same once more, on its right
        property var src: cloudCanvas
        property vector4d cell: Qt.vector4d(0, 0, 1, 1)
        x: cloudCanvas.x + width; width: cloudCanvas.width; height: cloudCanvas.height; opacity: cloudCanvas.opacity
        fragmentShader: Qt.resolvedUrl("../shaders/sprite.frag.qsb")
    }
}
