/*
    Dessert. The scene lives in Scene.qml, loaded with a fresh URL each time
    so that edits are picked up without restarting plasmashell.
*/
import QtQuick
import org.kde.plasma.plasmoid

WallpaperItem {
    id: root
    Loader {
        id: scene
        anchors.fill: parent
        Component.onCompleted: setSource("Scene.qml?v=" + Date.now(), { wall: root })
    }
}
