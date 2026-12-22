import QtQuick

ShaderEffect {
    property var src
    property real k: 1
    property real a1: 0
    property real a2: 0
    property real fold: 0
    property real heading: 0
    property real bank: 0
    property real body: 2
    property real lightSide: root.lifeC.lightX > x ? 1 : -1
    property real side: width
    property real px: 0
    property real py: 0
    width: 76 * k; height: width
    x: px - width / 2; y: py - height / 2
    mesh: GridMesh { resolution: Qt.size(6, 40) }
    vertexShader: Qt.resolvedUrl("../shaders/bird.vert.qsb"); fragmentShader: Qt.resolvedUrl("../shaders/bird.frag.qsb")
}
