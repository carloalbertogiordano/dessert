import QtQuick

// Heat shimmer: calm warm air makes a thin band over the horizon wobble
ShaderEffect {
    id: shimmer
    readonly property real heat: root.cfg.animations.heat_shimmer && !root.calm && (root.motion || root.twin) && root.wind < 35 && root.elev > 12 && root.localHour > 10 && root.localHour < 16.5
                                 ? root.clamp((root.elev - 12) / 15, 0.35, 1) : 0
    visible: heat > 0
    y: Math.round(root.height * 0.575); width: root.width; height: Math.round(root.height * 0.055)
    readonly property var back: root.card ?? backDunes
    property var src: root.card ? root.card.texture : backDunes
    property real t: root.clock
    property real amp: heat * root.height / 900 * 1.1 / Math.max(1, width)
    property real y0: (y - back.y) / Math.max(1, back.height)
    property real span: height / Math.max(1, back.height)
    fragmentShader: Qt.resolvedUrl("../shaders/shimmer.frag.qsb")
}
