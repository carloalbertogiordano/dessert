import QtQuick
import "../lib/dunes.js" as Dunes

ShaderEffect {
    property var src
    property real from: 0                      // where the skin starts, share of the height
    property real y0: y / Math.max(1, root.height)      // from whole pixels, so that map and dunes coincide
    property real span: height / Math.max(1, root.height)
    property real front: 0
    readonly property var ls: Dunes.lightState(root.duneOpts())
    readonly property real day: root.clamp((root.elev + 1) / 6, 0, 1)
    readonly property var ridge: root.field.layers.length > 4 ? root.field.layers[4] : null
    function v3(c) { return Qt.vector3d(c[0] / 255, c[1] / 255, c[2] / 255) }
    property real s: root.height / 1080
    property real drift: skin.drift
    property real cover: root.cloud
    property real veil: root.clamp((root.cloud - 0.72) / 0.24, 0, 1)
    property real shadow: root.clamp(root.cloud * 6, 0, 1) * (0.62 * day + 0.42 * root.nightness * root.moonLight)
    property real rip: skin.rip
    property real rake: day > 0 ? day * (1 - 0.55 * root.clamp((root.elev - 6) / 40, 0, 1)) : 0.55 * root.moonLight * root.nightness
    property vector2d size: Qt.vector2d(root.width, root.height)
    property vector3d crest: ridge ? Qt.vector3d(ridge.summit[0] / root.width, ridge.summit[1] / root.height, ridge.leftY / root.height) : Qt.vector3d(1, 1, 1)
    property vector3d lit: v3(Dunes.duneMix(ls.lit, ls.rim, 0.45))
    property vector3d dark: v3(ls.shade)
    property vector4d av0: skin.av0
    property vector4d av1: skin.av1
    property vector4d av2: skin.av2
    y: Math.round(root.height * from); width: root.width; height: root.height - y
    visible: ridge !== null && (shadow > 0.01 || front > 0.5)
    fragmentShader: Qt.resolvedUrl("../shaders/living.frag.qsb")
}
