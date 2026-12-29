import QtQuick
import QtQuick.Window
import org.kde.taskmanager as TaskManager
import org.kde.kwindowsystem

// Is this screen covered by a maximised or full screen window, on the desktop in use?
Item {
    id: root
    readonly property bool covered: !KWindowSystem.showingDesktop && n > 0
    property int n: 0
    property string through: ""                    // apps one can see through: "konsole, kitty"
    readonly property var clear: through.toLowerCase().split(/[\s,]+/).filter(s => s !== "")
    // since Plasma 6.7 or so each screen may be on a desktop of its own
    property var here: desks.currentDesktop
    readonly property int desktop: Math.max(0, desks.desktopIds.findIndex(d => String(d) === String(here)))      // from 0
    readonly property int count: desks.numberOfDesktops
    function look() { here = (desks.currentDesktopByScreenName ? desks.currentDesktopByScreenName(root.Screen.name) : undefined) || desks.currentDesktop }
    TaskManager.VirtualDesktopInfo { id: desks; onCurrentDesktopChanged: root.look() }
    Connections { target: desks; ignoreUnknownSignals: true; function onCurrentDesktopForScreenChanged() { root.look() } }
    Component.onCompleted: look()
    TaskManager.ActivityInfo { id: acts }
    TaskManager.TasksModel {
        id: tasks
        groupMode: TaskManager.TasksModel.GroupDisabled
        filterByVirtualDesktop: true; virtualDesktop: root.here
        filterByActivity: true; activity: acts.currentActivity
        filterByScreen: true; screenGeometry: Qt.rect(root.Screen.virtualX, root.Screen.virtualY, root.Screen.width, root.Screen.height)
        filterMinimized: true
    }
    Instantiator {
        model: tasks
        delegate: QtObject {
            required property var model
            readonly property bool full: !model.IsHidden && (model.IsMaximized === true || model.IsFullScreen === true) && !root.clear.some(s => String(model.AppId ?? "").toLowerCase().includes(s))
            onFullChanged: root.n += full ? 1 : -1
            Component.onDestruction: if (full) root.n--
        }
    }
}
