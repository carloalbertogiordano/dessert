import QtQuick
import "../lib/caravans.js" as Tales

// A pool in its hollow, with palms and grass: painted once a minute at most, moved by the graphics chip (pool.frag)
Item {
    id: pool
    property int plane: 1
    property var life: null                        // Tales.poolLife()
    property real spot: 0
    property real flat: 0
    property real r: 0                             // half its width, in units
    property bool changing: false                  // it rises or dries up in sight
    readonly property bool mirrors: show.on && show.basin && visible      // somebody stands beside it
    readonly property real k: root.lifeK * root.sizeOn(plane)
    readonly property var bands: Tales.pondBands(k)
    readonly property var water: Tales.waterline({ x: 560, r: r, life: life || Tales.standing(0) }, k, bands.ground)
    width: Math.ceil(1120 * k); height: bands.high
    x: Math.round(spot - width / 2); y: Math.round(flat) - bands.ground
    Baked {
        id: still
        width: pool.width; height: pool.bands.deep; keep: pool.changing; on: pool.visible && pool.life !== null && pool.r > 0
        key: [pool.life, pool.spot, pool.flat, pool.r, pool.k, root.lifeC]
        paint: ctx => {
            const o = show.look(pool.x, pool.y, pool.plane); o.t = 0; o.ground = X => show.levelled(X + pool.x, pool.spot, pool.flat, pool.r, pool.plane) - pool.y
            Tales.paintPond(ctx, { x: 560, r: pool.r, life: pool.life }, o, show.sky(), pool.bands)
        }
    }
    ShaderEffectSource {      // the feet of whoever is on the far shore; taken once a beat, or it would ask for frames of its own
        id: feet
        readonly property real high: Math.ceil(62 * pool.k)
        sourceItem: pool.mirrors ? show.company : null; live: false; visible: false
        sourceRect: Qt.rect(pool.x, pool.y + Math.round(pool.water.axis) - high, pool.width, high); textureSize: Qt.size(pool.width, high)
    }
    Connections { target: root; enabled: pool.mirrors; function onBeat() { feet.scheduleUpdate() } }
    ShaderEffect {
        anchors.fill: parent; visible: still.ready
        property var src: still.texture
        property var walkers: pool.mirrors ? feet : still.texture
        property real k: pool.k
        property real t: root.clock
        property real wind: root.wind
        property real axis: Math.round(pool.water.axis)
        property real shown: pool.mirrors ? feet.high : 0
        property real deep: pool.bands.deep
        property vector2d size: Qt.vector2d(pool.width, pool.height)
        property vector4d rows: Qt.vector4d(...pool.bands.rows)
        property vector4d tall: Qt.vector4d(...pool.bands.tall)
        property vector4d water: Qt.vector4d(pool.width / 2, pool.water.y, pool.water.r, pool.water.d)
        property vector4d glint: { const c = Tales.lifeMix(show.sky()[1], [255, 246, 224], 0.6); return Qt.vector4d(c[0] / 255, c[1] / 255, c[2] / 255, 0.55) }
        fragmentShader: Qt.resolvedUrl("../shaders/pool.frag.qsb")
    }
}
