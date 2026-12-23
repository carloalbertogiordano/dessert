import QtQuick
import org.kde.kirigami as Kirigami

// Are animations wanted in the settings of the system?
QtObject { readonly property bool wanted: Kirigami.Units.longDuration > 1 }
