import QtQuick

ShaderEffect {
    id: saltation
    y: frontDune.y; width: frontDune.width; height: frontDune.height
    visible: root.windy && power > 0.01
    property var src: frontDune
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
