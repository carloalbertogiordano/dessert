/*
    Meatloaf splash: dawn over the dunes. The sun rises with each loading
    stage and the last frame matches the desktop wallpaper.
*/
import QtQuick
import org.kde.kirigami as Kirigami

Rectangle {
    id: root
    color: "#0B0604"

    property int stage
    // 0 = night (lock screen), 1 = sunset sky of the desktop wallpaper
    property real p: 0
    onStageChanged: p = Math.min(1, stage / 6)
    Behavior on p {
        NumberAnimation {
            duration: Kirigami.Units.longDuration > 1 ? 1400 : 0
            easing.type: Easing.InOutQuad
        }
    }

    function mix(a, b) {
        return Qt.rgba(a.r + (b.r - a.r) * p, a.g + (b.g - a.g) * p,
                       a.b + (b.b - a.b) * p, 1)
    }

    // Sky: same gradient stops as the two wallpapers
    Rectangle {
        anchors.fill: parent
        gradient: Gradient {
            GradientStop { position: 0.0; color: root.mix(Qt.color("#0B0604"), Qt.color("#1A0E08")) }
            GradientStop { position: 0.35; color: root.mix(Qt.color("#140B06"), Qt.color("#3D2314")) }
            GradientStop { position: 0.55; color: root.mix(Qt.color("#28160E"), Qt.color("#A67F8E")) }
            GradientStop { position: 0.66; color: root.mix(Qt.color("#3A2026"), Qt.color("#B8753A")) }
            GradientStop { position: 1.0; color: root.mix(Qt.color("#3A2026"), Qt.color("#B8753A")) }
        }
    }

    // Sun: ends where the wallpaper's sun is (68% x, 60% y, r = 95 px at 1080p)
    Rectangle {
        readonly property real r: root.height * 95 / 1080
        width: 2 * r; height: 2 * r; radius: r
        color: "#E8D5B7"
        x: root.width * 0.68 - r
        y: root.height * (0.82 - 0.22 * root.p) - r
    }

    Image {
        anchors.fill: parent
        source: "images/dunes-day.png"
        fillMode: Image.Stretch
    }
    Image {
        anchors.fill: parent
        source: "images/dunes-night.png"
        fillMode: Image.Stretch
        opacity: 1 - root.p
    }
}
