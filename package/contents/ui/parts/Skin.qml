import QtQuick
import "../lib/dunes.js" as Dunes

ShaderEffect {
    property DuneMap map
    property var src: map?.texture ?? null
    property var clouds: skin.clouds
    property real y0: map?.y0 ?? 0                   // from whole pixels, so that map and dunes coincide
    property real span: map?.span ?? 1
    property real front: 0
    readonly property var ls: Dunes.lightState(root.duneOpts())
    readonly property real day: root.clamp((root.elev + 1) / 6, 0, 1)
    function v3(c) { return Qt.vector3d(c[0] / 255, c[1] / 255, c[2] / 255) }
    property real s: root.height / 1080
    property real slip: skin.slip
    property real spare: skin.spare
    property real cover: root.cloud
    property real veil: root.clamp((root.cloud - 0.72) / 0.24, 0, 1)
    property real shadow: skin.shadow
    property real rip: skin.rip
    property real rake: day > 0 ? day * (1 - 0.55 * root.clamp((root.elev - 6) / 40, 0, 1)) : 0.55 * root.moonLight * root.nightness
    property vector4d high: skin.high
    property vector4d low: skin.low
    property vector2d near: skin.near
    property vector2d size: Qt.vector2d(root.width, root.height)
    property vector3d lit: v3(Dunes.duneMix(ls.lit, ls.rim, 0.45))
    property vector3d dark: v3(ls.shade)
    property vector4d av0: skin.av0
    property vector4d av1: skin.av1
    property vector4d av2: skin.av2
    y: map?.y ?? 0; width: map?.width ?? 0; height: map?.height ?? 0
    visible: map !== null && map.ready && (shadow > 0.01 || front > 0.5)
    fragmentShader: Qt.resolvedUrl("../shaders/living.frag.qsb")
}
