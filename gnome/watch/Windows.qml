import QtQuick
import QtQuick.Window

// Is this screen covered by a maximised or full screen window? The extension knows
Item { readonly property bool covered: host.covered.includes(Window.window ? Window.window.spot : "") }
