import QtQuick

// One monitor: clicks go through to the desktop below
Window {
    id: desk
    required property var settings
    property string spot: ""
    flags: Qt.FramelessWindowHint | Qt.WindowTransparentForInput | Qt.WindowDoesNotAcceptFocus
    color: "black"
    QtObject { id: wall; property var configuration: desk.settings; property color accentColor }
    Loader { anchors.fill: parent; Component.onCompleted: setSource("scene/Scene.qml", { wall: wall }); onStatusChanged: if (status === Loader.Error) Qt.exit(1) }      // better no window than a black one
}
