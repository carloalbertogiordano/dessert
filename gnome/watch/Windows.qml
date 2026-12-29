import QtQuick
import QtQuick.Window

// Is this screen covered by a maximised or full screen window, and which workspace is in use? The extension knows
Item {
    readonly property bool covered: host.covered.includes(Window.window ? Window.window.spot : "")
    readonly property int desktop: host.desktop      // from 0
    readonly property int count: host.count
}
