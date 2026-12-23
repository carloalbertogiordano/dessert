import QtQuick

// Heat shimmer: calm warm air makes a thin band over the horizon wobble
ShaderEffect {
    id: shimmer
    readonly property real heat: root.cfg.animations.heat_shimmer && !root.calm && root.motion && root.wind < 35 && root.elev > 12 && root.localHour > 10 && root.localHour < 16.5
                                 ? root.clamp((root.elev - 12) / 15, 0.35, 1) : 0
    visible: heat > 0
    y: Math.round(root.height * 0.575); width: root.width; height: Math.round(root.height * 0.055)
    property var src: ShaderEffectSource { sourceItem: shimmer.visible ? backGround : null; sourceRect: Qt.rect(0, shimmer.y, shimmer.width, shimmer.height) }
    property real t: root.clock
    property real amp: heat * root.height / 900 * 1.1 / Math.max(1, width)
    property real y0: 0
    property real span: 1
    fragmentShader: Qt.resolvedUrl("../shaders/shimmer.frag.qsb")
}
