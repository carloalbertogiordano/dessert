/*
    Dessert. The scene lives in Scene.qml, loaded with a fresh URL each time
    so that edits are picked up without restarting plasmashell.
*/
import QtQuick
import org.kde.plasma.plasmoid

WallpaperItem {
    id: root
    // seen only if a new Plasma or Qt cannot load the scene: a plain dusk, not a black screen
    Rectangle {
        anchors.fill: parent
        visible: scene.status === Loader.Error
        gradient: Gradient {
            GradientStop { position: 0; color: "#2b2140" }
            GradientStop { position: 0.62; color: "#c9785a" }
            GradientStop { position: 0.63; color: "#8a5a44" }
            GradientStop { position: 1; color: "#4a2f2a" }
        }
    }
    Loader {
        id: scene
        anchors.fill: parent
        layer.enabled: true      // painted apart: a widget that moves on the desktop does not make the whole desert be painted again
        Component.onCompleted: setSource("Scene.qml?v=" + Date.now(), { wall: root })
    }
}
