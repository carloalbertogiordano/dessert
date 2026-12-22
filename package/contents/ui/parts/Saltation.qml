import QtQuick

ShaderEffect {
    id: saltation
    y: Math.round(root.height * 0.6); width: root.width; height: root.height - y
    visible: root.windy && power > 0.01
    property var src: ShaderEffectSource { sourceItem: saltation.visible ? frontDune : null; sourceRect: Qt.rect(0, saltation.y, saltation.width, saltation.height) }
    property real t: root.clock
    property real dir: root.windDir
    property real power: Math.min(1.4, Math.max(0, (root.gust - 24) / 22)) * (1 - 0.7 * root.nightness)
    property real y0: 0
    property real span: 1
    property vector2d size: Qt.vector2d(width, height)
    property real s: root.height / 1080
    property color sand: root.sandColor
    fragmentShader: Qt.resolvedUrl("../shaders/sheet.frag.qsb")
}
